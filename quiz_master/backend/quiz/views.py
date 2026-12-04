import logging
import os
import traceback
import random
import string
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import DatabaseError, transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from rest_framework import viewsets, status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes, parser_classes, throttle_classes
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .consumers import runtime_sessions, _init_session, _question_payload
from .ai_question_generator import (
    GeminiGenerationError,
    generate_questions_for_topic,
    generate_questions_from_context,
)
from .game_start_utils import (
    COUNTDOWN_SECONDS,
    build_game_start_payload,
    maybe_promote_expired_starting_session,
    resolve_first_question,
)
from .models import QuizSet, QuizSession, SessionQuizSet, Participant, Question, Choice, BackgroundSetting
from .question_image_utils import DEFAULT_QUESTION_IMAGE, is_safe_question_image, resolve_question_image
from .serializers import (
    QuizSetSerializer, QuizSessionSerializer, SessionQuizSetSerializer,
    ParticipantSerializer, QuestionSerializer, _session_total_questions,
)

User = get_user_model()
logger = logging.getLogger(__name__)


def _participant_payload(participant, total_questions=None):
    correct_count = getattr(participant, 'correct_answers_count', None)
    if correct_count is None:
        correct_count = participant.answers.filter(correct=True).count()
    answered_count = getattr(participant, 'answered_count_val', None)
    if answered_count is None:
        answered_count = participant.answers.count()
    if total_questions is None:
        total_questions = _session_total_questions(participant.session)

    return {
        "id": participant.id,
        "username": participant.username,
        "score": participant.score or 0,
        "total_response_time": participant.total_response_time or 0,
        "avatar_id": participant.avatar_id or 0,
        "avatar_url": participant.avatar_url or None,
        "correct_answers": correct_count,
        "answered_count": answered_count,
        "total_questions": total_questions,
    }


def _session_participants_payload(session):
    total_questions = _session_total_questions(session)
    participants_qs = (
        session.participants.annotate(
            correct_answers_count=Count('answers', filter=Q(answers__correct=True), distinct=True),
            answered_count_val=Count('answers', distinct=True),
        )
        .order_by('joined_at', 'id')
    )
    return [
        _participant_payload(participant, total_questions=total_questions)
        for participant in participants_qs
    ]


# ----------------- Utility: Extract text and parse PDF questions -----------------
def _extract_text_from_pdf(uploaded) -> str:
    if hasattr(uploaded, 'seek'):
        try:
            uploaded.seek(0)
        except Exception:
            pass

    reader_cls = None
    try:
        from pypdf import PdfReader as _PypdfReader
        reader_cls = _PypdfReader
    except ImportError:
        from PyPDF2 import PdfReader as _PyPDF2Reader
        reader_cls = _PyPDF2Reader

    reader = reader_cls(uploaded)
    parts = []
    for page in reader.pages:
        try:
            parts.append(page.extract_text() or "")
        except Exception:
            continue
    return "\n".join(parts)


def _finalize_parsed_question(item):
    choices = []
    has_correct = False
    for c in item.get("choices", []):
        is_corr = bool(c.get("is_correct"))
        if is_corr:
            has_correct = True
        choices.append({
            "text": str(c.get("text") or "").strip(),
            "is_correct": is_corr,
        })
    if choices and not has_correct:
        choices[0]["is_correct"] = True
    return {
        "text": item["text"],
        "timer_seconds": item.get("timer_seconds", 20),
        "image": resolve_question_image(item.get("image")),
        "choices": choices,
    }


def _parse_text_to_questions(raw_text: str):
    lines = [l.strip() for l in raw_text.splitlines()]
    question_pattern = re.compile(r"^\s*(?:Q(?:uestion)?\s*)?(\d{1,3})[\.\)\:]\s+(.*)", re.IGNORECASE)
    option_pattern = re.compile(r"^\s*\(?([A-Da-d])\)?[\.\)\:]\s+(.*)")
    answer_pattern = re.compile(
        r"^\s*(?:Correct\s+Answer|Answer|Ans)\s*[:\-]\s*\(?([A-Da-d])\)?(?:[\.\)\:\s].*)?$",
        re.IGNORECASE,
    )

    questions = []
    current = None

    for line in lines:
        if not line:
            continue

        answer_match = answer_pattern.match(line)
        if answer_match and current is not None:
            correct_answer = answer_match.group(1).upper()
            for choice in current.get("choices", []):
                if choice.get("letter") == correct_answer:
                    choice["is_correct"] = True
            continue

        qmatch = question_pattern.match(line)
        if qmatch:
            if current is not None and current.get("text") and len(current.get("choices", [])) >= 2:
                questions.append(_finalize_parsed_question(current))
            current = {
                "text": qmatch.group(2).strip(),
                "timer_seconds": 20,
                "image": DEFAULT_QUESTION_IMAGE,
                "choices": []
            }
            continue

        omatch = option_pattern.match(line)
        if omatch and current is not None:
            raw_opt = omatch.group(2).strip()
            marked_correct = False
            if raw_opt.endswith("*"):
                raw_opt = raw_opt[:-1].strip()
                marked_correct = True
            choice_letter = omatch.group(1).upper()
            current["choices"].append({
                "text": raw_opt,
                "is_correct": marked_correct,
                "letter": choice_letter
            })
            continue

        if current is not None:
            if current.get("choices"):
                current["choices"][-1]["text"] += " " + line
            elif current.get("text"):
                current["text"] += " " + line
            else:
                current["text"] = line

    if current is not None and current.get("text") and len(current.get("choices", [])) >= 2:
        questions.append(_finalize_parsed_question(current))

    return questions


# ----------------- Utility: Guess a quiz title from extracted text -----------------
def _guess_title_from_text(raw_text: str) -> str:
    try:
        lines = [l.strip() for l in raw_text.splitlines()]
        question_pattern = re.compile(r"^\s*(?:Q(?:uestion)?\s*)?\d{1,3}[\)\.:]\s+", re.IGNORECASE)
        option_pattern = re.compile(r"^\s*\(?[A-Da-d]\)?[\)\.:]\s+")
        answer_pattern = re.compile(r"^\s*(?:Correct\s+Answer|Answer|Ans)\s*[:\-]\s*\(?[A-Da-d]\)?", re.IGNORECASE)
        for line in lines:
            if not line:
                continue
            if question_pattern.match(line):
                continue
            if option_pattern.match(line):
                continue
            if answer_pattern.match(line):
                continue
            return line[:120]
    except Exception:
        pass
    return ""


class QuizSetViewSet(viewsets.ModelViewSet):
    serializer_class = QuizSetSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def get_queryset(self):
        return QuizSet.objects.filter(
            created_by=self.request.user, session_only=False
        ).prefetch_related('questions__choices')


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def quizsets(request):
    if request.method == 'GET':
        quizzes = QuizSet.objects.filter(
            created_by=request.user, session_only=False
        ).prefetch_related('questions__choices')
        serializer = QuizSetSerializer(quizzes, many=True)
        return Response(serializer.data)

    if request.method == 'POST':
        serializer = QuizSetSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def quizset_detail(request, quizset_id):
    try:
        quizset = QuizSet.objects.prefetch_related(
            'questions__choices'
        ).get(id=quizset_id, created_by=request.user)
    except QuizSet.DoesNotExist:
        return Response({"error": "Quiz set not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        serializer = QuizSetSerializer(quizset)
        return Response(serializer.data)

    elif request.method == 'PUT':
        serializer = QuizSetSerializer(quizset, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        quizset.delete()
        return Response({"message": "Quiz set deleted successfully"}, status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def question_detail(request, quizset_id, question_id):
    try:
        quizset = QuizSet.objects.get(id=quizset_id, created_by=request.user)
        question = quizset.questions.prefetch_related('choices').get(id=question_id)
    except (QuizSet.DoesNotExist, Question.DoesNotExist):
        return Response({"error": "Question not found"}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        serializer = QuestionSerializer(question)
        return Response(serializer.data)

    elif request.method == 'PUT':
        serializer = QuestionSerializer(question, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == 'DELETE':
        question.delete()
        return Response({"message": "Question deleted successfully"}, status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def active_session(request):
    active_session = QuizSession.objects.filter(
        host=request.user, finished=False
    ).prefetch_related('quiz_sets__quiz_set__questions__choices').first()
    if active_session:
        serializer = QuizSessionSerializer(active_session)
        return Response(serializer.data)
    return Response({"active": False})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_session(request):
    quiz_set_ids = request.data.get('quiz_set_ids', [])

    if not quiz_set_ids:
        return Response({"error": "At least one quiz set is required"}, status=status.HTTP_400_BAD_REQUEST)

    # Auto-close all stale unfinished sessions for this user (browser closed, server restarted, etc.)
    QuizSession.objects.filter(
        host=request.user,
        finished=False
    ).update(finished=True, session_active=False, state='ended')

    while True:
        code = ''.join(random.choices(string.digits, k=6))
        if not QuizSession.objects.filter(code=code).exists():
            break

    session = QuizSession.objects.create(code=code, host=request.user, started=False, finished=False)

    owned_quizsets = list(QuizSet.objects.filter(id__in=quiz_set_ids, created_by=request.user))
    if len(owned_quizsets) != len(quiz_set_ids):
        return Response({"error": "You can only start sessions with your own quiz sets."}, status=status.HTTP_403_FORBIDDEN)

    quizset_map = {q.id: q for q in owned_quizsets}
    for i, quiz_set_id in enumerate(quiz_set_ids):
        quiz_set = quizset_map.get(quiz_set_id)
        if quiz_set is None:
            continue
        SessionQuizSet.objects.create(session=session, quiz_set=quiz_set, order=i)

    return Response({"code": session.code, "session_id": session.id})


@api_view(['GET'])
@permission_classes([AllowAny])
def session_quiz(request, code):
    session = get_object_or_404(
        QuizSession.objects.prefetch_related(
            'quiz_sets__quiz_set__questions__choices'
        ),
        code=code
    )
    maybe_promote_expired_starting_session(session)
    try:
        request.session['active_game_pin'] = code
        request.session.modified = True
    except Exception:
        pass
    serializer = QuizSessionSerializer(session)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([AllowAny])
def validate_pin(request, code):
    exists = QuizSession.objects.filter(code=code, finished=False).exists()
    if exists:
        return Response({"valid": True})
    try:
        request.session['active_game_pin'] = code
        request.session.modified = True
    except Exception:
        pass
    return Response({"valid": False}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([AllowAny])
def join_session(request, code):
    username = str(request.data.get('username') or '').strip()
    avatar_id = request.data.get('avatar_id', 0)
    if not username:
        return Response({"error": "Username is required"}, status=status.HTTP_400_BAD_REQUEST)

    code = code.strip().upper()

    try:
        with transaction.atomic():
            session = QuizSession.objects.get(code=code, finished=False)

            if session.started:
                existing_participant = Participant.objects.filter(
                    session=session, username__iexact=username
                ).first()
                if existing_participant:
                    return Response({"error": "You were already in the game session"}, status=status.HTTP_409_CONFLICT)
                return Response(
                    {"error": "The quiz has already started. New participants cannot join."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            existing_participant = Participant.objects.filter(
                session=session, username__iexact=username
            ).first()
            if existing_participant:
                return Response(
                    {"error": "Username is already taken, please choose another."},
                    status=status.HTTP_409_CONFLICT,
                )

            participant = Participant.objects.create(session=session, username=username, avatar_id=avatar_id)

        try:
            request.session['active_game_pin'] = session.code
            request.session['player_username'] = username
            request.session.modified = True
        except Exception:
            pass

        try:
            rs = _init_session(session.code)
            if username not in rs["usernames"]:
                rs["usernames"].append(username)
            channel_layer = get_channel_layer()
            payload = {
                "type": "participant_join",
                "participant": _participant_payload(participant, total_questions=_session_total_questions(session)),
            }
            async_to_sync(channel_layer.group_send)(f"quiz_{session.code}", {"type": "send_json", "payload": payload})
            participants_list = _session_participants_payload(session)
            payload = {
                "type": "lobby_update",
                "participants": participants_list,
                "count": len(participants_list),
            }
            async_to_sync(channel_layer.group_send)(f"quiz_{session.code}", {"type": "send_json", "payload": payload})
        except Exception:
            pass

        serializer = ParticipantSerializer(participant)
        return Response(serializer.data)

    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        traceback.print_exc()
        return Response({"error": f"Server error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([AllowAny])
def check_username_availability(request, code, username):
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        # username__iexact = case-insensitive check
        # so "AAA", "aaa", "Aaa" are all treated as the same name
        existing_participant = Participant.objects.filter(
            session=session,
            username__iexact=username   # ✅ only this line changed
        ).first()
        return Response({
            "available": existing_participant is None,
            "message": "Username is available" if existing_participant is None else "Username is already taken"
        })
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
@permission_classes([AllowAny])
def session_participants(request, code):
    try:
        session = QuizSession.objects.get(code=code)
        total_questions = _session_total_questions(session)
        participants = (
            session.participants.annotate(
                correct_answers_count=Count('answers', filter=Q(answers__correct=True), distinct=True),
                answered_count_val=Count('answers', distinct=True),
            )
            .order_by('joined_at', 'id')
        )
        serializer = ParticipantSerializer(
            participants,
            many=True,
            context={'total_questions': total_questions},
        )
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Invalid session code"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([AllowAny])
def leave_session(request, code):
    try:
        session = QuizSession.objects.get(code=code, finished=False)
        username = request.data.get('username')

        if not username:
            return Response({"error": "Username is required"}, status=status.HTTP_400_BAD_REQUEST)

        participant = Participant.objects.filter(session=session, username=username).first()
        if participant:
            participant.delete()
            try:
                if code in runtime_sessions:
                    usernames = runtime_sessions[code]["usernames"]
                    if username in usernames:
                        usernames.remove(username)
                channel_layer = get_channel_layer()
                payload = {"type": "participant_leave", "username": username}
                async_to_sync(channel_layer.group_send)(f"quiz_{code}", {"type": "send_json", "payload": payload})
                payload = {
                    "type": "lobby_update",
                    "participants": _session_participants_payload(session),
                    "count": session.participants.count(),
                }
                async_to_sync(channel_layer.group_send)(f"quiz_{code}", {"type": "send_json", "payload": payload})
            except Exception:
                pass
            return Response({"message": "Successfully left session"})
        else:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": f"Server error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def start_quiz(request, code):
    try:
        session = QuizSession.objects.prefetch_related(
            'quiz_sets__quiz_set__questions__choices'
        ).get(code=code, host=request.user, finished=False)

        if session.started and session.state in (
            QuizSession.STATE_WAITING,
            QuizSession.STATE_STARTING,
            QuizSession.STATE_QUESTION,
            QuizSession.STATE_ANSWER_REVEAL,
            QuizSession.STATE_LEADERBOARD,
            QuizSession.STATE_CLOSED,
        ):
            payload = {
                "error": "Game has already started.",
                "already_started": True,
                "state": session.state,
            }
            if session.state == QuizSession.STATE_STARTING:
                payload["game_start"] = build_game_start_payload(session)
            return Response(payload, status=status.HTTP_409_CONFLICT)

        first_sqs = session.quiz_sets.select_related('quiz_set').order_by('order', 'id').first()
        if not first_sqs:
            return Response({"error": "No quiz sets added to session"}, status=status.HTTP_400_BAD_REQUEST)

        all_completed = session.quiz_sets.filter(completed=False).count() == 0
        if all_completed:
            session.quiz_sets.update(completed=False)
            session.finished = False

        session.current_quiz_set = first_sqs.quiz_set
        first_question = resolve_first_question(session)
        if not first_question:
            return Response({"error": "Quiz set has no questions"}, status=status.HTTP_400_BAD_REQUEST)

        session.current_quiz_set = first_sqs.quiz_set
        session.current_question = None
        session.current_question_index = 0
        session.started = True
        session.session_active = True
        session.state = QuizSession.STATE_WAITING
        session.timer_duration_seconds = 0
        session.state_started_at = None
        session.save(update_fields=[
            'current_quiz_set',
            'current_question',
            'current_question_index',
            'started',
            'session_active',
            'state',
            'timer_duration_seconds',
            'state_started_at',
            'finished',
        ])

        rs = _init_session(session.code)
        old_countdown = rs.get("_countdown_task")
        if old_countdown and not old_countdown.done():
            old_countdown.cancel()
        old_close = rs.get("close_task")
        if old_close and not old_close.done():
            old_close.cancel()

        rs["active"] = True
        rs["status"] = "waiting"
        rs["topic"] = first_sqs.quiz_set.title
        rs["countdown_started_at"] = None
        rs["game_start_payload"] = None
        rs["question_index"] = 0
        rs["current_q"] = None
        rs["counts"] = {}
        rs["question_start"] = None
        rs["_countdown_task"] = None
        rs["_countdown_nonce"] = None

        # Hold state: quiz is started and ready for host to click Broadcast
        rs["game_start_payload"] = None

        channel_layer = get_channel_layer()
        if channel_layer:
            try:
                async_to_sync(channel_layer.group_send)(
                    f"quiz_{code}",
                    {"type": "send_json", "payload": {"type": "quiz_started"}},
                )
                async_to_sync(channel_layer.group_send)(
                    f"quiz_{code}",
                    {
                        "type": "send_json",
                        "payload": {
                            "type": "host_update",
                            "status": "quiz_started",
                            "topic": first_sqs.quiz_set.title,
                        },
                    },
                )
            except Exception as e:
                print(f"[start_quiz group_send]: {e}")

        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def start_broadcast_countdown(request, code):
    try:
        session = QuizSession.objects.prefetch_related(
            'quiz_sets__quiz_set__questions__choices'
        ).get(code=code, host=request.user, finished=False)

        if session.started and session.state in (
            QuizSession.STATE_STARTING,
            QuizSession.STATE_QUESTION,
            QuizSession.STATE_ANSWER_REVEAL,
            QuizSession.STATE_LEADERBOARD,
            QuizSession.STATE_CLOSED,
        ):
            payload = {
                "error": "Broadcast countdown has already started.",
                "already_started": True,
                "state": session.state,
            }
            if session.state == QuizSession.STATE_STARTING:
                payload["game_start"] = build_game_start_payload(session)
            return Response(payload, status=status.HTTP_409_CONFLICT)

        first_sqs = session.quiz_sets.select_related('quiz_set').order_by('order', 'id').first()
        if not first_sqs:
            return Response({"error": "No quiz sets added to session"}, status=status.HTTP_400_BAD_REQUEST)

        if not session.current_quiz_set_id:
            session.current_quiz_set = first_sqs.quiz_set

        first_question = resolve_first_question(session)
        if not first_question:
            return Response({"error": "Quiz set has no questions"}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        session.current_quiz_set = first_question.quiz
        session.current_question = first_question
        session.current_question_index = 0
        session.started = True
        session.session_active = True
        session.state = QuizSession.STATE_STARTING
        session.timer_duration_seconds = COUNTDOWN_SECONDS
        session.state_started_at = now
        session.save(update_fields=[
            'current_quiz_set',
            'current_question',
            'current_question_index',
            'started',
            'session_active',
            'state',
            'timer_duration_seconds',
            'state_started_at',
        ])

        rs = _init_session(session.code)
        old_countdown = rs.get("_countdown_task")
        if old_countdown and not old_countdown.done():
            old_countdown.cancel()
        old_close = rs.get("close_task")
        if old_close and not old_close.done():
            old_close.cancel()

        first_q_payload = _question_payload(first_question)
        rs["active"] = True
        rs["status"] = "starting"
        rs["topic"] = first_question.quiz.title
        rs["countdown_started_at"] = int(now.timestamp() * 1000)
        rs["question_index"] = 0
        rs["current_q"] = first_q_payload
        rs["last_q"] = first_q_payload
        rs["counts"] = {}
        rs["question_start"] = None
        rs["_countdown_task"] = None
        rs["_countdown_nonce"] = None

        game_start_payload = build_game_start_payload(session, first_question=first_question, now=now)
        rs["game_start_payload"] = game_start_payload

        channel_layer = get_channel_layer()
        if channel_layer:
            try:
                async_to_sync(channel_layer.group_send)(
                    f"quiz_{code}",
                    {"type": "send_json", "payload": game_start_payload},
                )
                async_to_sync(channel_layer.group_send)(
                    f"quiz_{code}",
                    {
                        "type": "send_json",
                        "payload": {
                            "type": "host_update",
                            "status": "starting",
                            "topic": game_start_payload["topic"],
                        },
                    },
                )
            except Exception as e:
                print(f"[start_broadcast_countdown group_send]: {e}")

        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def end_quiz(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user)
        session.finished = True
        session.session_active = False
        session.state = 'ended'
        session.started = False
        session.current_question = None
        session.save(update_fields=['finished', 'session_active', 'state', 'started', 'current_question'])

        channel_layer = get_channel_layer()
        if channel_layer:
            try:
                for payload_data in [
                    {"type": "session_ended", "action": "end_session", "status": "ended"},
                    {"type": "quiz_ended", "action": "end_quiz", "status": "ended"},
                    {"type": "host_update", "status": "session_ended"},
                ]:
                    async_to_sync(channel_layer.group_send)(
                        f"quiz_{code}",
                        {"type": "send_json", "payload": payload_data}
                    )
            except Exception as e:
                print(f"[end_quiz group_send]: {e}")

        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def end_session(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user)
        session.finished = True
        session.session_active = False
        session.state = 'ended'
        session.started = False
        session.current_question = None
        session.save(update_fields=['finished', 'session_active', 'state', 'started', 'current_question'])

        channel_layer = get_channel_layer()
        if channel_layer:
            try:
                for payload_data in [
                    {"type": "session_ended", "action": "end_session", "status": "ended"},
                    {"type": "quiz_ended", "action": "end_quiz", "status": "ended"},
                    {"type": "host_update", "status": "session_ended"},
                ]:
                    async_to_sync(channel_layer.group_send)(
                        f"quiz_{code}",
                        {"type": "send_json", "payload": payload_data}
                    )
            except Exception as e:
                print(f"[end_session group_send]: {e}")

        serializer = QuizSessionSerializer(session)
        return Response(serializer.data)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def next_quiz_set(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)

        if session.current_quiz_set:
            current_session_quiz = session.quiz_sets.filter(quiz_set=session.current_quiz_set).first()
            if current_session_quiz:
                current_session_quiz.completed = True
                current_session_quiz.save()

        next_session_quiz = session.quiz_sets.filter(completed=False).first()

        if next_session_quiz:
            session.current_quiz_set = next_session_quiz.quiz_set
            session.current_question_index = 0
            session.save()
            serializer = QuizSessionSerializer(session)
            return Response(serializer.data)
        else:
            session.finished = True
            session.save()
            serializer = QuizSessionSerializer(session)
            return Response({"message": "All quiz sets completed", "session": serializer.data})

    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def next_question(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)

        if not session.current_quiz_set:
            return Response({"error": "No active quiz set"}, status=status.HTTP_400_BAD_REQUEST)

        questions = session.current_quiz_set.questions.prefetch_related(
            'choices'
        ).all().order_by('order')
        total_questions = questions.count()

        if total_questions == 0:
            return Response({"error": "No questions in current quiz set"}, status=status.HTTP_400_BAD_REQUEST)

        if session.current_question_index >= total_questions - 1:
            return Response({"error": "Already at the last question of this quiz set"}, status=status.HTTP_400_BAD_REQUEST)

        session.current_question_index += 1
        session.save()

        next_question = questions[session.current_question_index]

        serializer = QuizSessionSerializer(session)
        return Response({
            "session": serializer.data,
            "next_question": {
                "id": next_question.id,
                "text": next_question.text,
                "timer_seconds": next_question.timer_seconds,
                "order": next_question.order,
                "image": resolve_question_image(next_question.image),
                "choices": [
                    {
                        "id": choice.id,
                        "text": choice.text,
                        "is_correct": choice.is_correct,
                        "image": choice.image,
                    } for choice in next_question.choices.all()
                ]
            },
            "question_index": session.current_question_index,
            "total_questions": total_questions
        })

    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([AllowAny])
def admin_register(request):
    try:
        email = request.data.get('email', '').strip()
        password = request.data.get('password', '')
        username = request.data.get('username', '').strip()
        logger.info(
            "admin_register request received username=%s email=%s",
            username or "<empty>",
            email or "<empty>",
        )

        if not email:
            logger.warning("admin_register validation failed: missing email")
            return Response({'error': 'Email is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not password:
            logger.warning("admin_register validation failed: missing password for email=%s", email)
            return Response({'error': 'Password is required'}, status=status.HTTP_400_BAD_REQUEST)
        if '@' not in email or '.' not in email.split('@')[-1]:
            logger.warning("admin_register validation failed: invalid email format email=%s", email)
            return Response({'error': 'Invalid email format'}, status=status.HTTP_400_BAD_REQUEST)
        if not username:
            username = email.split('@')[0]
        if len(username) < 3:
            logger.warning("admin_register validation failed: short username username=%s", username)
            return Response({'error': 'Username must be at least 3 characters long'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            logger.warning("admin_register validation failed: duplicate email email=%s", email)
            return Response({'error': 'User with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username__iexact=username).exists():
            logger.warning("admin_register validation failed: duplicate username username=%s", username)
            return Response({'error': 'Username already taken'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            is_staff=True
        )
        token, created = Token.objects.get_or_create(user=user)
        logger.info("admin_register succeeded user_id=%s username=%s email=%s", user.id, user.username, user.email)

        return Response({
            'token': token.key,
            'email': user.email,
            'username': user.username,
            'is_staff': user.is_staff,
            'is_superuser': user.is_superuser
        }, status=status.HTTP_201_CREATED)

    except DatabaseError as e:
        logger.error(f"Database error during admin_register: {str(e)}\n{traceback.format_exc()}")
        return Response({'error': 'Database connection failed. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        if 'UNIQUE constraint failed' in str(e) or 'duplicate key' in str(e).lower():
            if 'username' in str(e):
                return Response({'error': 'Username already taken'}, status=status.HTTP_400_BAD_REQUEST)
            elif 'email' in str(e):
                return Response({'error': 'User with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({'error': 'User already exists'}, status=status.HTTP_400_BAD_REQUEST)
        logger.error(f"Unexpected error in admin_register: {str(e)}\n{traceback.format_exc()}")
        return Response({'error': 'Registration failed. Please check your input and try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def admin_login(request):
    identifier = request.data.get('username') or request.data.get('email')
    password = request.data.get('password')
    logger.info("admin_login request received identifier=%s", identifier or "<empty>")

    if not identifier or not password:
        logger.warning("admin_login validation failed: missing identifier or password")
        return Response({'error': 'username/email and password required'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier),
            is_staff=True
        ).first()
        if not user:
            logger.warning("admin_login failed: user not found identifier=%s", identifier)
            return Response({'error': 'invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
    except Exception as e:
        logger.error("admin_login lookup error identifier=%s error=%s\n%s", identifier, str(e), traceback.format_exc())
        return Response({'error': 'invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.check_password(password):
        logger.warning("admin_login failed: bad password identifier=%s user_id=%s", identifier, user.id)
        return Response({'error': 'invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

    token, _ = Token.objects.get_or_create(user=user)
    logger.info("admin_login succeeded user_id=%s username=%s email=%s", user.id, user.username, user.email)
    return Response({
        'token': token.key,
        'email': user.email,
        'username': user.username,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def reports_quiz(request, quiz_id: int):
    try:
        quizset = QuizSet.objects.get(id=quiz_id, created_by=request.user)
    except QuizSet.DoesNotExist:
        return Response({"detail": "Quiz set not found"}, status=status.HTTP_404_NOT_FOUND)

    sessions_qs = SessionQuizSet.objects.filter(quiz_set=quizset).values_list('session_id', flat=True)
    participants_qs = Participant.objects.filter(session_id__in=sessions_qs)

    all_participants = [
        {
            "username": p.username,
            "score": int(p.score or 0),
            "time_seconds": int((p.total_response_time or 0) / 1000),
            "submitted": p.score > 0 or p.total_response_time > 0,
        }
        for p in participants_qs
    ]

    total_joined = len(all_participants)
    present_count = len([p for p in all_participants if p["submitted"]])
    absent_count = total_joined - present_count

    return Response({
        "total_joined": total_joined,
        "present_count": present_count,
        "absent_count": absent_count,
        "participants": all_participants,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_pdf(request):
    uploaded = request.FILES.get('file') or request.FILES.get('pdf')
    if not uploaded:
        return Response({"error": "No PDF file uploaded. Use field name 'file'"}, status=status.HTTP_400_BAD_REQUEST)

    content_type = getattr(uploaded, 'content_type', '') or ''
    if 'pdf' not in content_type and not uploaded.name.lower().endswith('.pdf'):
        return Response({"error": "Uploaded file is not a PDF"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        try:
            extracted_text = _extract_text_from_pdf(uploaded)
        except Exception as e:
            return Response({"error": f"Failed to parse PDF: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

        if not extracted_text.strip():
            return Response({"error": "No extractable text found in PDF"}, status=status.HTTP_400_BAD_REQUEST)

        questions = _parse_text_to_questions(extracted_text)
        source = "pdf-parser"
        if not questions:
            ai_extracted = generate_questions_from_context(
                extracted_text,
                count=8,
                timer_seconds=20,
            )
            if ai_extracted:
                questions = ai_extracted
                source = "gemini-pdf"

        guessed_title = _guess_title_from_text(extracted_text) or (uploaded.name.rsplit('.', 1)[0] if getattr(uploaded, 'name', None) else "")
        return Response({
            "questions": questions,
            "count": len(questions),
            "title": guessed_title,
            "source": source,
        })
    except Exception as e:
        return Response({"error": f"Server error processing PDF: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def auto_create_questions_from_pdf(request):
    uploaded = request.FILES.get('file') or request.FILES.get('pdf')
    quiz_id = request.data.get('quiz_id')

    if not uploaded:
        return Response({"error": "No PDF file uploaded. Use field name 'file'"}, status=status.HTTP_400_BAD_REQUEST)
    if not quiz_id:
        return Response({"error": "quiz_id is required"}, status=status.HTTP_400_BAD_REQUEST)

    content_type = getattr(uploaded, 'content_type', '') or ''
    if 'pdf' not in content_type and not uploaded.name.lower().endswith('.pdf'):
        return Response({"error": "Uploaded file is not a PDF"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        quiz = QuizSet.objects.get(id=quiz_id, created_by=request.user)
    except QuizSet.DoesNotExist:
        return Response({"error": "Quiz not found or you don't have permission"}, status=status.HTTP_404_NOT_FOUND)

    try:
        try:
            extracted_text = _extract_text_from_pdf(uploaded)
        except Exception as e:
            return Response({"error": f"Failed to parse PDF: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

        if not extracted_text.strip():
            return Response({"error": "No extractable text found in PDF"}, status=status.HTTP_400_BAD_REQUEST)

        questions_data = _parse_text_to_questions(extracted_text)

        if not questions_data:
            return Response({"error": "No valid questions found in PDF"}, status=status.HTTP_400_BAD_REQUEST)

        created_questions = []
        question_order = 1

        for question_data in questions_data:
            question = Question.objects.create(
                quiz=quiz,
                text=question_data['text'],
                timer_seconds=question_data.get('timer_seconds', 20),
                order=question_order,
                image=resolve_question_image(question_data.get('image')),
            )
            for choice_data in question_data.get('choices', []):
                Choice.objects.create(
                    question=question,
                    text=choice_data['text'],
                    is_correct=choice_data.get('is_correct', False)
                )
            created_questions.append({
                'id': question.id,
                'text': question.text,
                'order': question.order,
                'choices_count': len(question_data.get('choices', []))
            })
            question_order += 1

        return Response({
            "message": f"Successfully created {len(created_questions)} questions",
            "questions_created": len(created_questions),
            "quiz_id": quiz.id,
            "questions": created_questions
        })

    except Exception as e:
        return Response({"error": f"Server error processing PDF: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
@parser_classes([MultiPartParser, FormParser])
def upload_avatar(request):
    image = request.FILES.get('image')
    if not image:
        return Response({'error': 'No image provided'}, status=status.HTTP_400_BAD_REQUEST)
    from django.core.files.storage import default_storage
    from django.core.files.base import ContentFile
    import uuid, os
    ext = os.path.splitext(image.name)[1] or '.jpg'
    filename = f'avatars/{uuid.uuid4().hex}{ext}'
    path = default_storage.save(filename, ContentFile(image.read()))
    url = request.build_absolute_uri(settings.MEDIA_URL + path)
    return Response({'url': url})


@api_view(['GET'])
@permission_classes([AllowAny])
def my_answers(request, code):
    username = request.query_params.get('username', '').strip()
    if not username:
        return Response({"error": "username is required"}, status=status.HTTP_400_BAD_REQUEST)
    try:
        session = QuizSession.objects.get(code=code.strip().upper())
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

    try:
        participant = Participant.objects.get(session=session, username__iexact=username)
    except Participant.DoesNotExist:
        return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

    answer_map = {
        ar.question_id: ar
        for ar in participant.answers.select_related('choice').all()
    }

    # Build ordered question list safely: iterate SessionQuizSets in order,
    # then each quiz's questions ordered by (order, id). Deduplicate by question id.
    seen_ids = set()
    questions = []
    for sqs in SessionQuizSet.objects.filter(session=session).order_by('order').select_related('quiz_set'):
        for q in sqs.quiz_set.questions.prefetch_related('choices').order_by('order', 'id'):
            if q.id not in seen_ids:
                seen_ids.add(q.id)
                questions.append(q)

    result = []
    for i, q in enumerate(questions):
        correct_choice = next((c for c in q.choices.all() if c.is_correct), None)
        ar = answer_map.get(q.id)
        result.append({
            "question_number": i + 1,
            "question_text": q.text,
            "selected_choice_id": ar.choice_id if ar else None,
            "selected_choice_text": ar.choice.text if ar and ar.choice_id else None,
            "correct_choice_id": correct_choice.id if correct_choice else None,
            "correct_choice_text": correct_choice.text if correct_choice else None,
            "is_correct": ar.correct if ar else False,
        })

    return Response(result)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_questions_to_session(request, code):
    try:
        session = QuizSession.objects.get(code=code, host=request.user, finished=False)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

    questions_data = request.data.get('questions', [])
    if not questions_data:
        return Response({"error": "No questions provided"}, status=status.HTTP_400_BAD_REQUEST)

    session_quiz = session.quiz_sets.filter(quiz_set__session_only=True).first()
    if session_quiz:
        quiz_set = session_quiz.quiz_set
    else:
        quiz_set = QuizSet.objects.create(
            created_by=request.user,
            title=f"Live Questions - {code}",
            session_only=True
        )
        SessionQuizSet.objects.create(session=session, quiz_set=quiz_set, order=999)

    created = []
    current_order = quiz_set.questions.count() + 1

    for q_data in questions_data:
        raw_img = q_data.get('image')
        if not is_safe_question_image(raw_img):
            return Response({"error": "Invalid question image."}, status=status.HTTP_400_BAD_REQUEST)
        question = Question.objects.create(
            quiz=quiz_set,
            text=q_data['text'],
            timer_seconds=q_data.get('timer_seconds', 20),
            order=current_order,
            image=resolve_question_image(raw_img),
        )
        for choice_data in q_data.get('choices', []):
            Choice.objects.create(
                question=question,
                text=choice_data['text'],
                is_correct=choice_data.get('is_correct', False)
            )
        created.append({"id": question.id, "text": question.text, "image": question.image})
        current_order += 1

    return Response({
        "message": f"{len(created)} question(s) added successfully",
        "questions_created": len(created),
        "questions": created
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_session_question_image(request, code, question_id):
    code = code.strip().upper()
    try:
        session = QuizSession.objects.get(code=code, host=request.user)
    except QuizSession.DoesNotExist:
        return Response({"error": "Session not found"}, status=status.HTTP_404_NOT_FOUND)

    quiz_set_ids = list(session.quiz_sets.values_list('quiz_set_id', flat=True))
    if session.current_quiz_set_id and session.current_quiz_set_id not in quiz_set_ids:
        quiz_set_ids.append(session.current_quiz_set_id)

    question = Question.objects.filter(id=question_id, quiz_id__in=quiz_set_ids).first()
    if not question:
        return Response({"error": "Question not found in session"}, status=status.HTTP_404_NOT_FOUND)

    raw_image = request.data.get('image')
    if not is_safe_question_image(raw_image):
        return Response({"error": "Invalid question image."}, status=status.HTTP_400_BAD_REQUEST)

    resolved_image = resolve_question_image(raw_image)
    question.image = resolved_image
    question.save(update_fields=['image'])

    rs = runtime_sessions.get(session.code)
    if rs:
        for key in ('current_q', 'last_q'):
            cached_q = rs.get(key)
            if isinstance(cached_q, dict) and cached_q.get('id') == question.id:
                cached_q['image'] = resolved_image

    try:
        channel_layer = get_channel_layer()
        if channel_layer:
            async_to_sync(channel_layer.group_send)(
                f"quiz_{session.code}",
                {
                    "type": "send_json",
                    "payload": {
                        "type": "question_image_update",
                        "question_id": question.id,
                        "image": resolved_image,
                    },
                },
            )
    except Exception:
        logger.debug("Failed to broadcast question_image_update for session=%s", session.code)

    return Response({"question_id": question.id, "image": resolved_image}, status=status.HTTP_200_OK)


ALLOWED_THEME_IDS = {
    BackgroundSetting.THEME_OCEAN_GOLD,
    BackgroundSetting.THEME_MIDNIGHT_AURORA,
    BackgroundSetting.THEME_ROYAL_SUNSET,
    BackgroundSetting.THEME_EMERALD_ARENA,
    BackgroundSetting.THEME_COSMIC_NEON,
    BackgroundSetting.THEME_CUSTOM,
}
ALLOWED_BG_IMAGE_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.gif'}
MAX_BG_IMAGE_BYTES = 5 * 1024 * 1024


def _serialize_background_setting(setting_obj):
    if not setting_obj:
        return {
            "theme_id": BackgroundSetting.THEME_OCEAN_GOLD,
            "custom_gradient": "",
            "custom_image_url": "",
            "updated_at": None,
        }
    return {
        "theme_id": setting_obj.theme_id or BackgroundSetting.THEME_OCEAN_GOLD,
        "custom_gradient": setting_obj.custom_gradient or "",
        "custom_image_url": setting_obj.custom_image_url or "",
        "updated_at": setting_obj.updated_at.isoformat() if setting_obj.updated_at else None,
    }


def _is_safe_image_url(value: str) -> bool:
    if not value:
        return True
    lower = value.strip().lower()
    return (
        lower.startswith('/media/')
        or lower.startswith('https://')
        or lower.startswith('http://')
        or lower.startswith('data:image/')
    )


def _broadcast_background_theme(payload):
    channel_layer = get_channel_layer()
    if not channel_layer:
        return
    codes = list(
        QuizSession.objects.order_by('-id').values_list('code', flat=True)[:15]
    )
    for code in codes:
        try:
            async_to_sync(channel_layer.group_send)(
                f"quiz_{code}",
                {
                    "type": "send_json",
                    "payload": {
                        "type": "theme_update",
                        "theme": payload,
                    },
                },
            )
        except Exception:
            logger.debug("Failed to broadcast theme_update to session=%s", code)


@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
def background_theme(request):
    if request.method == 'GET':
        setting_obj = BackgroundSetting.objects.filter(key='active').first()
        return Response(_serialize_background_setting(setting_obj))

    if not request.user or not request.user.is_authenticated:
        return Response(
            {"error": "Authentication credentials were not provided."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    if not getattr(request.user, 'is_staff', False):
        return Response(
            {"error": "Only admin users can update background design."},
            status=status.HTTP_403_FORBIDDEN,
        )

    theme_id = str(request.data.get('theme_id') or BackgroundSetting.THEME_OCEAN_GOLD).strip()
    if theme_id not in ALLOWED_THEME_IDS:
        return Response({"error": "Invalid background theme selected."}, status=status.HTTP_400_BAD_REQUEST)

    custom_gradient = str(request.data.get('custom_gradient') or '').strip()[:500]
    custom_image_url = str(request.data.get('custom_image_url') or '').strip()

    if 'expression(' in custom_gradient.lower() or 'javascript:' in custom_gradient.lower() or 'url(' in custom_gradient.lower():
        return Response({"error": "Invalid gradient value."}, status=status.HTTP_400_BAD_REQUEST)

    if not _is_safe_image_url(custom_image_url):
        return Response({"error": "Invalid image URL."}, status=status.HTTP_400_BAD_REQUEST)

    persisted_custom_gradient = ''
    if theme_id == BackgroundSetting.THEME_CUSTOM:
        persisted_custom_gradient = custom_gradient
    elif custom_gradient == 'no-overlay':
        persisted_custom_gradient = 'no-overlay'

    setting_obj, _ = BackgroundSetting.objects.update_or_create(
        key='active',
        defaults={
            'theme_id': theme_id,
            'custom_gradient': persisted_custom_gradient,
            'custom_image_url': custom_image_url,
            'updated_by': request.user,
        },
    )
    payload = _serialize_background_setting(setting_obj)
    _broadcast_background_theme(payload)
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_background_image(request):
    if not getattr(request.user, 'is_staff', False):
        return Response(
            {"error": "Only admin users can upload background images."},
            status=status.HTTP_403_FORBIDDEN,
        )

    image = request.FILES.get('image')
    if not image:
        return Response({"error": "No image provided."}, status=status.HTTP_400_BAD_REQUEST)

    if getattr(image, 'size', 0) > MAX_BG_IMAGE_BYTES:
        return Response({"error": "Image size must be 5 MB or smaller."}, status=status.HTTP_400_BAD_REQUEST)

    import os
    import uuid
    from django.core.files.base import ContentFile
    from django.core.files.storage import default_storage

    ext = os.path.splitext(image.name or '')[1].lower()
    if ext not in ALLOWED_BG_IMAGE_EXTS:
        return Response({"error": "Unsupported image format. Use PNG, JPG, WEBP, or GIF."}, status=status.HTTP_400_BAD_REQUEST)

    filename = f'backgrounds/{uuid.uuid4().hex}{ext}'
    saved_path = default_storage.save(filename, ContentFile(image.read()))
    media_url = f"{settings.MEDIA_URL.rstrip('/')}/{saved_path.lstrip('/')}"
    return Response({"url": media_url}, status=status.HTTP_201_CREATED)


class AIGenerateRateThrottle(UserRateThrottle):
    rate = os.getenv('DRF_THROTTLE_AI_GENERATE', '30/hour')


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AIGenerateRateThrottle])
def ai_generate_questions(request):
    topic = " ".join(str(request.data.get('topic') or '').split()).strip()
    if len(topic) < 2 or len(topic) > 120:
        return Response(
            {"error": "Please provide a valid quiz topic (2–120 characters)."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    subject = " ".join(str(request.data.get('subject') or topic).split()).strip()
    if len(subject) > 100:
        return Response(
            {"error": "Subject must be 100 characters or fewer."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    raw_count = request.data.get('count', 5)
    try:
        count = int(raw_count)
    except (TypeError, ValueError):
        return Response(
            {"error": "Question count must be a whole number between 1 and 30."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if count < 1 or count > 30:
        return Response(
            {"error": "Please request between 1 and 30 questions."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    difficulty = str(request.data.get('difficulty') or 'medium').strip().lower()
    if difficulty not in {'easy', 'medium', 'hard', 'mixed'}:
        return Response(
            {"error": "Difficulty must be Easy, Medium, Hard, or Mixed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    question_type = str(request.data.get('question_type') or 'MCQ').strip().upper()
    if question_type != 'MCQ':
        return Response(
            {"error": "Only MCQ question type is currently supported."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    raw_timer = request.data.get('timer_seconds', 20)
    try:
        timer_seconds = max(5, min(300, int(raw_timer)))
    except (TypeError, ValueError):
        timer_seconds = 20

    try:
        result = generate_questions_for_topic(
            topic=topic,
            count=count,
            difficulty=difficulty,
            timer_seconds=timer_seconds,
            subject=subject,
            question_type=question_type,
        )
        return Response(result, status=status.HTTP_200_OK)
    except GeminiGenerationError as exc:
        return Response(
            {"error": exc.message, "code": exc.error_code},
            status=exc.status_code,
        )

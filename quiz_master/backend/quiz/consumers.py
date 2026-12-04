import json
import asyncio
import logging
import time
import random
from urllib.parse import parse_qs

from channels.generic.websocket import AsyncWebsocketConsumer
from asgiref.sync import sync_to_async
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.authtoken.models import Token

from .models import (
    QuizSession,
    Participant,
    Question,
    Choice,
    AnswerRecord,
)
from .game_start_utils import (
    COUNTDOWN_SECONDS,
    COUNTDOWN_DURATION_MS,
    GO_TRANSITION_MS,
    TOTAL_START_DURATION_MS,
    build_game_start_payload,
    maybe_promote_expired_starting_session,
    resolve_first_question,
)
from .question_image_utils import resolve_question_image

logger = logging.getLogger(__name__)

# =========================================================
# HIGH PERFORMANCE QUIZ CONSUMER
# Optimized for 500+ users
# =========================================================

runtime_sessions = {}

GRAPH_DEBOUNCE_SEC = 0.4
LOBBY_BATCH_SEC = 0.5
MAX_CLIENTS_PER_SESSION = 500


# =========================================================
# SESSION FACTORY
# =========================================================
def _make_session():
    return {
        "current_q": None,
        "counts": {},
        "question_start": None,
        "status": "lobby",
        "last_q": None,
        "last_counts": {},
        "clients": set(),
        "host_channel": None,

        # IMPORTANT:
        # list is faster here than sorted(set())
        "usernames": [],

        "active": True,
        "duration": 10,

        "_graph_task": None,
        "_lobby_task": None,
        "_countdown_task": None,
        "_countdown_nonce": None,
        "countdown_started_at": None,
        "topic": None,
        "game_start_payload": None,
        "answered_keys": set(),

        # prevent old timers from closing new questions
        "close_task": None,
    }
    
def _init_session(code: str):
    if code not in runtime_sessions:
        runtime_sessions[code] = _make_session()

    return runtime_sessions[code]


def _question_payload(question):
    if not question:
        return None
    return {
        "id": question.id,
        "text": question.text,
        "timer_seconds": question.timer_seconds,
        "order": question.order,
        "image": resolve_question_image(question.image),
        "choices": [
            {
                "id": choice.id,
                "text": choice.text,
                "is_correct": choice.is_correct,
                "image": choice.image,
            }
            for choice in question.choices.all()
        ],
    }


# =========================================================
# CONSUMER
# =========================================================
class QuizConsumer(AsyncWebsocketConsumer):

    # =====================================================
    # CONNECT
    # =====================================================
    async def connect(self):

        self.session_code = self.scope["url_route"]["kwargs"]["session_code"]
        self.group_name = f"quiz_{self.session_code}"

        self.username = None
        self.is_host = False

        try:
            raw_qs = (self.scope.get("query_string") or b"").decode("utf-8", errors="ignore")
            query_params = parse_qs(raw_qs)
            token_key = (query_params.get("token") or [""])[0].strip()
            if token_key:
                self.is_host = await self._verify_host_token(token_key)
        except Exception:
            self.is_host = False

        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )

        await self.accept()

        if self.session_code not in runtime_sessions:
            runtime_sessions[self.session_code] = _make_session()

        rs = runtime_sessions[self.session_code]

        # MAX LIMIT
        if len(rs["clients"]) >= MAX_CLIENTS_PER_SESSION:

            await self.send(text_data=json.dumps({
                "type": "join_denied",
                "message": "Session full"
            }))

            await self.close()
            return

        rs["clients"].add(self.channel_name)

        await self._send_sync_state()

    # =====================================================
    # DISCONNECT
    # =====================================================
    async def disconnect(self, close_code):

        await self.channel_layer.group_discard(
            self.group_name,
            self.channel_name
        )

        rs = runtime_sessions.get(self.session_code)

        if rs:

            rs["clients"].discard(self.channel_name)

            # CLEANUP
            if not rs["clients"]:

                close_task = rs.get("close_task")

                if close_task:
                    close_task.cancel()

                countdown_task = rs.get("_countdown_task")

                if countdown_task and not countdown_task.done():
                    countdown_task.cancel()

                runtime_sessions.pop(self.session_code, None)

    # =====================================================
    # RECEIVE
    # =====================================================
    async def receive(self, text_data):

        try:
            data = json.loads(text_data)
        except:
            return

        action = data.get("action")

        if action in {
            "broadcast_question",
            "reveal_answer",
            "show_leaderboard",
            "start_quiz",
            "start_countdown",
            "end_quiz",
            "end_session",
            "next_question",
            "resume_question",
        }:
            if not await self._check_host_authorized(data):
                await self.send(text_data=json.dumps({
                    "type": "error",
                    "message": "Host authentication required",
                }))
                return

        # ==========================================
        # JOIN
        # ==========================================
        if action == "join":
            await self._handle_join(data)

        # ==========================================
        # QUESTION
        # ==========================================
        elif action == "broadcast_question":
            await self._handle_broadcast_question(data)

        elif action == "get_state":
            await self._send_current_state(data.get("username"))

        elif action == "reveal_answer":
            await self._handle_reveal_answer()

        elif action == "show_leaderboard":
            await self._handle_show_leaderboard()

        # ==========================================
        # ANSWER
        # ==========================================
        elif action == "answer":
            await self._handle_answer(data)

        # ==========================================
        # LEAVE
        # ==========================================
        elif action == "leave":
            await self._handle_leave(data)

        # ==========================================
        # QUIZ FLOW
        # ==========================================
        elif action == "start_quiz":
            await self._start_quiz()

        elif action == "start_countdown":
            await self._start_countdown()

        elif action == "end_quiz":
            await self._end_quiz()

        elif action == "end_session":
            await self._end_session()

        elif action == "next_question":
            await self._next_question()

        # ==========================================
        # EMOJI
        # ==========================================
        elif action == "emoji_reaction":
            await self._handle_emoji(data)

        # ==========================================
        # CHAT / KEYWORD
        # ==========================================
        elif action == "chat_message":
            await self._handle_chat_message(data)

        # ==========================================
        # RESUME QUESTION
        # ==========================================
        elif action == "resume_question":
            await self._handle_resume_question()

        # ==========================================
        # PAGINATION
        # ==========================================
        elif action == "get_participants_page":
            await self._send_participants_page(data)

        # ==========================================
        # AVATAR UPDATE
        # ==========================================
        elif action == "avatar_update":
            await self._handle_avatar_update(data)

        # ==========================================
        # PROFILE IMAGE UPDATE
        # ==========================================
        elif action == "profile_image_update":
            await self._handle_profile_image_update(data)

        # ==========================================
        # AVATAR IMAGE URL (server URL, not base64)
        # ==========================================
        elif action == "avatar_image_url":
            await self._handle_avatar_image_url(data)

    # =====================================================
    # JOIN
    # =====================================================
    async def _handle_join(self, data):

        username = (data.get("username") or "Guest").strip()

        avatar_id = int(data.get("avatar_id", 0))

        role = data.get("role", "participant")
        is_host_request = role == "host"

        rs = runtime_sessions.get(self.session_code)

        if not rs:
            return

        if is_host_request:
            is_authorized_host = self.is_host or await self._verify_host_token(data.get("token"))
            if not is_authorized_host:
                await self.send(text_data=json.dumps({
                    "type": "join_denied",
                    "message": "Host authentication required"
                }))
                await self.close()
                return
            self.username = username
            self.is_host = True
            rs["host_channel"] = self.channel_name
            await self.send(text_data=json.dumps({
                "type": "joined",
                "username": username,
                "role": "host"
            }))
            await self._send_sync_state(username)
            return

        is_valid = await self._validate_participant(username)

        if not is_valid:

            await self.send(text_data=json.dumps({
                "type": "join_denied",
                "message": "Access denied"
            }))

            await self.close()
            return

        self.username = username
        self.is_host = False

        if role not in ("participant", "player"):
            await self.send(text_data=json.dumps({
                "type": "join_denied",
                "message": "Invalid participant role"
            }))
            await self.close()
            return

        await self._create_participant_db(
            username,
            avatar_id
        )

        # ==========================================
        # FAST LIST APPEND
        # ==========================================
        if username not in rs["usernames"]:
            rs["usernames"].append(username)

        await self.send(text_data=json.dumps({
            "type": "joined",
            "username": username
        }))

        await self._send_sync_state(username)

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "participant_join",
                    "participant": {
                        "username": username,
                        "avatar_id": avatar_id,
                        "score": 0,
                    }
                }
            }
        )

        self._schedule_lobby_update(rs)

        # lightweight count
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "participant_count",
                    "count": len(rs["usernames"])
                }
            }
        )

    # =====================================================
    # QUESTION BROADCAST
    # =====================================================
    async def _handle_broadcast_question(self, data):

        q = dict(data.get("question") or {})
        q["image"] = resolve_question_image(q.get("image"))

        expires_in = int(
            data.get(
                "expires_in",
                q.get("timer_seconds", 30)
            )
        )

        rs = runtime_sessions.get(self.session_code)

        if not rs:
            return

        q = self._shuffle_question_choices(q)

        # CANCEL OLD TIMER
        old_task = rs.get("close_task")

        if old_task:
            old_task.cancel()

        counts = {
            str(c["id"]): 0
            for c in q["choices"]
        }

        rs["current_q"] = q
        rs["counts"] = counts
        rs["question_start"] = int(time.time() * 1000)
        rs["duration"] = expires_in
        rs["status"] = "question"
        rs["last_q"] = q
        rs["last_counts"] = counts
        rs["answered_keys"] = set()
        await self._set_session_state("question", question_id=q.get("id"), question_index=data.get("question_index"), duration=expires_in)

        # BROADCAST
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "question",
                    "question": q,
                    "expires_in": expires_in,
                    "duration": expires_in,
                }
            }
        )

        # NEW TIMER
        rs["close_task"] = asyncio.create_task(
            self._close_question_after(
                self.session_code,
                expires_in
            )
        )

    # =====================================================
    # ANSWER
    # =====================================================
    async def _handle_answer(self, data):

        selected_choice_id = str(
            data.get("selected_choice_id", "")
        )

        username = data.get("username", "")

        rt = int(
            data.get("response_time_ms", 0)
        )

        rs = runtime_sessions.get(self.session_code)

        if not rs or not rs["current_q"] or rs.get("status") != "question":
            return

        q_id = rs["current_q"].get("id")
        username_key = str(username or "").strip().lower()
        if not q_id or not username_key:
            return

        dedup_key = (q_id, username_key)
        answered_keys = rs.setdefault("answered_keys", set())
        if dedup_key in answered_keys:
            return
        answered_keys.add(dedup_key)

        if selected_choice_id in rs["counts"]:
            rs["counts"][selected_choice_id] += 1

        # background db save
        asyncio.create_task(
            self._persist_answer_task(
                username,
                selected_choice_id,
                rt,
                rs["current_q"]
            )
        )

        self._schedule_graph_update(rs)

    # =====================================================
    # LEAVE
    # =====================================================
    async def _handle_leave(self, data):

        username = data.get("username", "")

        if username:

            asyncio.create_task(
                self._remove_participant_db(username)
            )

            rs = runtime_sessions.get(self.session_code)

            if rs:

                if username in rs["usernames"]:
                    rs["usernames"].remove(username)

                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        "type": "send_json",
                        "payload": {
                            "type": "participant_leave",
                            "username": username,
                        }
                    }
                )

                self._schedule_lobby_update(rs)

                await self.channel_layer.group_send(
                    self.group_name,
                    {
                        "type": "send_json",
                        "payload": {
                            "type": "participant_count",
                            "count": len(rs["usernames"])
                        }
                    }
                )

    # =====================================================
    # EMOJI
    # =====================================================
    async def _handle_emoji(self, data):

        emoji = data.get("emoji")
        username = data.get("username")

        if emoji and username:

            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "send_json",
                    "payload": {
                        "type": "emoji_reaction",
                        "emoji": emoji,
                        "username": username,
                        "timestamp": int(time.time() * 1000)
                    }
                }
            )

    # =====================================================
    # CHAT MESSAGE
    # =====================================================
    async def _handle_chat_message(self, data):

        message = data.get("message")
        username = data.get("username", "Host")

        if not message:
            return

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "chat_message_event",
                "message": message,
                "username": username,
            }
        )

    async def chat_message_event(self, event):

        await self.send(text_data=json.dumps({
            "type": "chat_message",
            "message": event["message"],
            "username": event["username"],
        }))

    # =====================================================
    # RESUME
    # =====================================================
    async def _handle_resume_question(self):

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "resume_question_event",
            }
        )

    async def resume_question_event(self, event):

        await self.send(text_data=json.dumps({
            "type": "resume_question"
        }))

    async def _handle_reveal_answer(self):
        rs = runtime_sessions.get(self.session_code)
        if not rs:
            return

        q = rs.get("last_q") or rs.get("current_q")
        counts = dict(rs.get("last_counts") or rs.get("counts") or {})
        rs["status"] = "answer_reveal"
        rs["current_q"] = q
        rs["counts"] = counts
        rs["question_start"] = None
        rs["last_q"] = q
        rs["last_counts"] = counts
        await self._set_session_state("answer_reveal", question_id=q.get("id") if q else None)

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "correct_revealed",
                    "question": q,
                    "counts": counts,
                }
            }
        )

    async def _handle_show_leaderboard(self):
        rs = runtime_sessions.get(self.session_code)
        if not rs:
            return

        q = rs.get("last_q") or rs.get("current_q")
        counts = dict(rs.get("last_counts") or rs.get("counts") or {})
        rs["status"] = "leaderboard"
        rs["current_q"] = q
        rs["counts"] = counts
        rs["question_start"] = None
        rs["last_q"] = q
        rs["last_counts"] = counts
        await self._set_session_state("leaderboard", question_id=q.get("id") if q else None)

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "leaderboard_shown",
                    "question": q,
                    "counts": counts,
                }
            }
        )

    # =====================================================
    # PARTICIPANTS PAGE
    # =====================================================
    async def _send_participants_page(self, data):

        rs = runtime_sessions.get(self.session_code)

        if not rs:
            return

        page = int(data.get("page", 0))

        page_size = max(
            1,
            min(int(data.get("page_size", 50)), 200)
        )

        names = rs["usernames"]

        total = len(names)

        start = page * page_size
        end = start + page_size

        chunk = names[start:end]

        await self.send(text_data=json.dumps({
            "type": "participants_page",
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, -(-total // page_size)),
            "usernames": chunk,
        }))

    # =====================================================
    # QUIZ FLOW
    # =====================================================
    def _ensure_countdown_task(self, session_code, started_at_ms):
        if not started_at_ms:
            return
        rs = runtime_sessions.get(session_code)
        if not rs or rs.get("status") != "starting":
            return
        existing_task = rs.get("_countdown_task")
        if existing_task and not existing_task.done() and rs.get("_countdown_nonce") == started_at_ms:
            return
        if existing_task and not existing_task.done():
            existing_task.cancel()
        rs["_countdown_nonce"] = started_at_ms
        rs["_countdown_task"] = asyncio.create_task(
            self._countdown_then_open_q1(session_code, started_at_ms)
        )

    async def _countdown_then_open_q1(self, session_code, started_at_ms):
        try:
            target_ms = int(started_at_ms) + TOTAL_START_DURATION_MS
            delay_sec = max(0.0, (target_ms - int(time.time() * 1000)) / 1000.0)
            if delay_sec > 0:
                await asyncio.sleep(delay_sec)

            rs = runtime_sessions.get(session_code)
            if not rs or rs.get("status") != "starting" or rs.get("_countdown_nonce") != started_at_ms:
                return

            q_payload = await self._activate_first_question_db(session_code)
            if not q_payload:
                return

            q = self._shuffle_question_choices(q_payload)
            expires_in = int(q.get("timer_seconds") or 20)
            counts = {str(c["id"]): 0 for c in q.get("choices", [])}

            old_close = rs.get("close_task")
            if old_close and not old_close.done():
                old_close.cancel()

            rs["current_q"] = q
            rs["last_q"] = q
            rs["counts"] = counts
            rs["last_counts"] = counts
            rs["question_index"] = 0
            rs["question_start"] = int(time.time() * 1000)
            rs["duration"] = expires_in
            rs["status"] = "question"
            rs["game_start_payload"] = None
            rs["_countdown_task"] = None
            rs["answered_keys"] = set()

            await self.channel_layer.group_send(
                f"quiz_{session_code}",
                {
                    "type": "send_json",
                    "payload": {
                        "type": "question",
                        "question": q,
                        "expires_in": expires_in,
                        "duration": expires_in,
                        "question_index": 0,
                    },
                },
            )
            await self.channel_layer.group_send(
                f"quiz_{session_code}",
                {
                    "type": "send_json",
                    "payload": {
                        "type": "host_update",
                        "status": "question",
                        "question_index": 0,
                    },
                },
            )

            rs["close_task"] = asyncio.create_task(
                self._close_question_after(session_code, expires_in)
            )
        except asyncio.CancelledError:
            return

    async def _start_quiz(self):
        topic, already_started = await self._start_quiz_db()
        if already_started or topic is None:
            return

        rs = _init_session(self.session_code)
        rs["active"] = True
        rs["status"] = "waiting"
        rs["current_q"] = None
        rs["counts"] = {}
        rs["question_start"] = None
        rs["countdown_started_at"] = None
        rs["topic"] = topic
        rs["game_start_payload"] = None

        await self.channel_layer.group_send(
            self.group_name,
            {"type": "send_json", "payload": {"type": "quiz_started"}},
        )
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "host_update",
                    "status": "quiz_started",
                    "topic": topic,
                },
            },
        )

    async def _start_countdown(self):
        game_start_payload, already_started = await self._start_countdown_db()
        if not game_start_payload:
            return

        rs = _init_session(self.session_code)
        if not already_started:
            rs["active"] = True
            rs["status"] = "starting"
            rs["current_q"] = None
            rs["counts"] = {}
            rs["question_start"] = None
            rs["countdown_started_at"] = game_start_payload.get("started_at_ms")
            rs["topic"] = game_start_payload.get("topic")
            rs["game_start_payload"] = game_start_payload

            await self.channel_layer.group_send(
                self.group_name,
                {"type": "send_json", "payload": game_start_payload},
            )
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "send_json",
                    "payload": {
                        "type": "host_update",
                        "status": "starting",
                        "topic": game_start_payload.get("topic"),
                    },
                },
            )
        elif rs.get("status") == "starting":
            self._ensure_countdown_task(self.session_code, game_start_payload.get("started_at_ms"))

    async def _end_quiz(self):

        rs = runtime_sessions.get(self.session_code)

        if not rs:
            return

        countdown_task = rs.get("_countdown_task")
        if countdown_task and not countdown_task.done():
            countdown_task.cancel()
            rs["_countdown_task"] = None

        rs["active"] = False
        rs["status"] = "ended"
        await self._set_session_state("ended", clear_question=True)

        counts = rs["counts"]
        current_q = rs["current_q"]

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "question_ended",
                    "counts": counts
                }
            }
        )
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "host_update",
                    "status": "quiz_ended",
                }
            }
        )

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "quiz_ended",
                    "question": current_q,
                    "counts": counts
                }
            }
        )

        rs["current_q"] = None
        rs["counts"] = {}
        rs["question_start"] = None

    async def _end_session(self):
        rs = runtime_sessions.get(self.session_code)
        if rs:
            countdown_task = rs.get("_countdown_task")
            if countdown_task and not countdown_task.done():
                countdown_task.cancel()
                rs["_countdown_task"] = None
            close_task = rs.get("close_task")
            if close_task and not close_task.done():
                close_task.cancel()
                rs["close_task"] = None
            rs["active"] = False
            rs["status"] = "ended"
            rs["current_q"] = None
            rs["counts"] = {}
            rs["question_start"] = None
        await self._set_session_state("ended", clear_question=True)

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "session_ended",
                    "action": "end_session",
                    "status": "ended",
                }
            }
        )
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "quiz_ended",
                    "action": "end_quiz",
                    "status": "ended",
                }
            }
        )
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "host_update",
                    "status": "session_ended",
                }
            }
        )

    async def _next_question(self):
        rs = runtime_sessions.get(self.session_code)
        if rs:
            rs["status"] = "waiting"
            rs["current_q"] = None
            rs["counts"] = {}
            rs["question_start"] = None
        await self._set_session_state("waiting", clear_question=True)

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "next_question"
                }
            }
        )
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "host_update",
                    "status": "next_question",
                }
            }
        )

    # =====================================================
    # AUTO CLOSE
    # =====================================================
    async def _close_question_after(self, session_code, secs):

        try:

            await asyncio.sleep(secs)

            rs = runtime_sessions.get(session_code)

            if not rs:
                return

            counts = dict(rs["counts"])

            await self.channel_layer.group_send(
                f"quiz_{session_code}",
                {
                    "type": "send_json",
                    "payload": {
                        "type": "question_closed",
                        "counts": counts
                    }
                }
            )

            rs["last_q"] = rs.get("current_q")
            rs["last_counts"] = counts
            rs["current_q"] = rs.get("current_q")
            rs["counts"] = counts
            rs["question_start"] = None
            rs["status"] = "closed"
            current_q = rs.get("current_q")
            await self._set_session_state("closed", question_id=current_q.get("id") if current_q else None)

        except asyncio.CancelledError:
            return

    def _shuffle_question_choices(self, question):
        q = dict(question)
        choices = [dict(choice) for choice in q.get("choices", [])]
        random.shuffle(choices)
        q["choices"] = choices
        return q

    async def _send_current_state(self, username=None):
        await self._send_sync_state(username, legacy=True)

    async def _send_sync_state(self, username=None, legacy=False):
        just_promoted = await self._hydrate_runtime_from_db()
        rs = runtime_sessions.get(self.session_code)
        if not rs:
            return

        payload = {
            "type": "current_state" if legacy else "sync_state",
            "state": rs.get("status", "waiting"),
            "status": rs.get("status", "waiting"),
            "counts": rs.get("counts") or rs.get("last_counts") or {},
            "question_index": rs.get("question_index", 0),
            "current_question_index": rs.get("question_index", 0),
            "session_active": rs.get("active", False),
        }

        status = rs.get("status", "waiting")
        if status == "starting":
            gs_payload = rs.get("game_start_payload")
            if gs_payload:
                started_at_ms = gs_payload.get("started_at_ms") or rs.get("countdown_started_at")
                now_ms = int(time.time() * 1000)
                elapsed_ms = max(0, now_ms - int(started_at_ms or now_ms))
                countdown_ms = int(gs_payload.get("countdown_ms") or COUNTDOWN_DURATION_MS)
                go_ms = int(gs_payload.get("go_ms") or GO_TRANSITION_MS)
                payload.update({
                    **gs_payload,
                    "type": "current_state" if legacy else "sync_state",
                    "status": "starting",
                    "state": "starting",
                    "server_time_ms": now_ms,
                    "countdown_remaining_ms": max(0, countdown_ms - elapsed_ms),
                    "total_remaining_ms": max(0, (countdown_ms + go_ms) - elapsed_ms),
                })
                if started_at_ms:
                    self._ensure_countdown_task(self.session_code, started_at_ms)
        else:
            current_q = rs.get("current_q")
            if current_q:
                remaining = 0
                if status == "question":
                    elapsed_sec = 0
                    if rs.get("question_start"):
                        elapsed_sec = (int(time.time() * 1000) - rs["question_start"]) / 1000
                    remaining = max(1, int(rs.get("duration", 20) - elapsed_sec))
                    close_task = rs.get("close_task")
                    if (not close_task or close_task.done()) and remaining > 0:
                        rs["close_task"] = asyncio.create_task(
                            self._close_question_after(self.session_code, remaining)
                        )
                payload.update({
                    "status": status,
                    "question": current_q,
                    "expires_in": remaining,
                    "duration": rs.get("duration", 20),
                    "timer_remaining": remaining,
                    "answered": await self._has_answered(username, current_q.get("id")),
                })

        await self.send(text_data=json.dumps(payload))

        if just_promoted and status == "question" and rs.get("current_q"):
            q = rs["current_q"]
            remaining = max(1, int(payload.get("expires_in") or rs.get("duration") or 20))
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "send_json",
                    "payload": {
                        "type": "question",
                        "question": q,
                        "expires_in": remaining,
                        "duration": rs.get("duration", 20),
                        "question_index": rs.get("question_index", 0),
                    },
                },
            )
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "send_json",
                    "payload": {
                        "type": "host_update",
                        "status": "question",
                        "question_index": rs.get("question_index", 0),
                    },
                },
            )

    # =====================================================
    # GRAPH UPDATE
    # =====================================================
    def _schedule_graph_update(self, rs):

        task = rs.get("_graph_task")

        if task and not task.done():
            return

        rs["_graph_task"] = asyncio.create_task(
            self._debounced_graph_update(rs)
        )

    async def _debounced_graph_update(self, rs):

        await asyncio.sleep(GRAPH_DEBOUNCE_SEC)

        counts = dict(rs["counts"])

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "graph_update",
                    "counts": counts
                }
            }
        )

        rs["_graph_task"] = None

    # =====================================================
    # AVATAR UPDATE
    # =====================================================
    async def _handle_avatar_update(self, data):
        username  = (data.get("username") or "").strip()
        avatar_id = int(data.get("avatar_id") or 0)

        if not username:
            return

        # Persist to DB
        await self._update_avatar_db(username, avatar_id)

        # Broadcast to all clients so every player sees the change
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "avatar_update",
                    "username": username,
                    "avatar_id": avatar_id,
                }
            }
        )
        rs = runtime_sessions.get(self.session_code)
        if rs:
            self._schedule_lobby_update(rs)

    # =====================================================
    # PROFILE IMAGE UPDATE
    # =====================================================
    async def _handle_profile_image_update(self, data):
        username = (data.get("username") or "").strip()
        image_data = data.get("image_data") or ""
        if not username or not image_data:
            return
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "profile_image_update",
                    "username": username,
                    "image_data": image_data,
                }
            }
        )

    # =====================================================
    # AVATAR IMAGE URL (server URL broadcast)
    # =====================================================
    async def _handle_avatar_image_url(self, data):
        username = (data.get("username") or "").strip()
        image_url = (data.get("image_url") or "").strip()
        if not username or not image_url:
            return
        await self._update_avatar_url_db(username, image_url)
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "avatar_image_url",
                    "username": username,
                    "image_url": image_url,
                }
            }
        )

    # =====================================================
    # LOBBY UPDATE  (sends full participant objects)
    # =====================================================
    def _schedule_lobby_update(self, rs):

        task = rs.get("_lobby_task")

        if task and not task.done():
            return

        rs["_lobby_task"] = asyncio.create_task(
            self._debounced_lobby_update(rs)
        )

    async def _debounced_lobby_update(self, rs):

        await asyncio.sleep(LOBBY_BATCH_SEC)

        # Fetch full participant data from DB so avatar_ids are included
        participants = await self._get_participants_with_avatars()

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "send_json",
                "payload": {
                    "type": "lobby_update",
                    "participants": participants,
                    "count": len(participants)
                }
            }
        )

        rs["_lobby_task"] = None

    # =====================================================
    # SEND JSON
    # =====================================================
    async def send_json(self, event):

        payload = event.get("payload")

        if payload:
            if payload.get("type") == "game_start" and payload.get("started_at_ms"):
                self._ensure_countdown_task(self.session_code, payload["started_at_ms"])
            await self.send(
                text_data=json.dumps(payload)
            )

    # =====================================================
    # DATABASE HELPERS
    # =====================================================
    @sync_to_async
    def _start_quiz_db(self):
        try:
            session = QuizSession.objects.select_related("current_quiz_set", "current_question").prefetch_related(
                "quiz_sets__quiz_set__questions__choices"
            ).get(code=self.session_code, finished=False)
        except QuizSession.DoesNotExist:
            return None, False

        if session.started:
            return None, True

        first_question = resolve_first_question(session)
        if not first_question:
            return None, False

        session.current_quiz_set = first_question.quiz
        session.current_question = None
        session.current_question_index = 0
        session.started = True
        session.session_active = True
        session.state = QuizSession.STATE_WAITING
        session.timer_duration_seconds = 0
        session.state_started_at = None
        session.save(update_fields=[
            "current_quiz_set",
            "current_question",
            "current_question_index",
            "started",
            "session_active",
            "state",
            "timer_duration_seconds",
            "state_started_at",
        ])
        return first_question.quiz.title, False

    @sync_to_async
    def _start_countdown_db(self):
        try:
            session = QuizSession.objects.select_related("current_quiz_set", "current_question").prefetch_related(
                "quiz_sets__quiz_set__questions__choices"
            ).get(code=self.session_code, finished=False)
        except QuizSession.DoesNotExist:
            return None, False

        if session.state == QuizSession.STATE_STARTING and session.started:
            return build_game_start_payload(session, first_question=session.current_question), True

        if session.started and session.state in (
            QuizSession.STATE_QUESTION,
            QuizSession.STATE_ANSWER_REVEAL,
            QuizSession.STATE_LEADERBOARD,
            QuizSession.STATE_CLOSED,
        ):
            return None, True

        first_question = resolve_first_question(session)
        if not first_question:
            return None, False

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
            "current_quiz_set",
            "current_question",
            "current_question_index",
            "started",
            "session_active",
            "state",
            "timer_duration_seconds",
            "state_started_at",
        ])
        return build_game_start_payload(session, first_question=first_question, now=now), False

    @sync_to_async
    def _activate_first_question_db(self, session_code):
        try:
            session = QuizSession.objects.select_related(
                "current_question", "current_quiz_set"
            ).prefetch_related("current_question__choices").get(code=session_code, finished=False)
        except QuizSession.DoesNotExist:
            return None

        question = session.current_question or resolve_first_question(session)
        if not question:
            return None

        if session.state == QuizSession.STATE_QUESTION and session.current_question_index == 0:
            return _question_payload(question)

        if session.state != QuizSession.STATE_STARTING:
            return None

        session.current_quiz_set = question.quiz
        session.current_question = question
        session.current_question_index = 0
        session.started = True
        session.session_active = True
        session.state = QuizSession.STATE_QUESTION
        session.timer_duration_seconds = int(question.timer_seconds or 20)
        session.state_started_at = timezone.now()
        session.save(update_fields=[
            "current_quiz_set",
            "current_question",
            "current_question_index",
            "started",
            "session_active",
            "state",
            "timer_duration_seconds",
            "state_started_at",
        ])
        return _question_payload(question)
    @sync_to_async
    def _set_session_state(self, state, question_id=None, question_index=None, duration=None, clear_question=False):
        try:
            session = QuizSession.objects.select_related("current_quiz_set").get(code=self.session_code)
            session.state = state
            session.session_active = state != "ended"
            session.started = False if state == "ended" else (state != "waiting" or session.started)
            session.finished = state == "ended"

            if clear_question:
                session.current_question = None
                session.timer_duration_seconds = 0
                session.state_started_at = None
            elif question_id:
                question = Question.objects.select_related("quiz").get(id=question_id)
                session.current_question = question
                session.current_quiz_set = question.quiz
                if question_index is None:
                    ids = list(
                        question.quiz.questions.order_by("order", "id").values_list("id", flat=True)
                    )
                    question_index = ids.index(question.id) if question.id in ids else session.current_question_index
                session.current_question_index = int(question_index)
                if duration is not None:
                    session.timer_duration_seconds = int(duration)
                if state == "question":
                    session.state_started_at = timezone.now()
            elif state in ("answer_reveal", "leaderboard", "closed"):
                session.state_started_at = None

            session.save(update_fields=[
                "state",
                "session_active",
                "started",
                "finished",
                "current_question",
                "current_quiz_set",
                "current_question_index",
                "timer_duration_seconds",
                "state_started_at",
            ])
        except Exception as exc:
            print("[set_session_state] error:", exc)

    @sync_to_async
    def _hydrate_runtime_from_db(self):
        try:
            session = QuizSession.objects.select_related(
                "current_question", "current_quiz_set"
            ).prefetch_related("current_question__choices", "participants").get(code=self.session_code)
        except QuizSession.DoesNotExist:
            return False

        was_starting = (
            self.session_code in runtime_sessions
            and runtime_sessions[self.session_code].get("status") == "starting"
        )
        promoted = maybe_promote_expired_starting_session(session)
        session.refresh_from_db()

        rs = _init_session(self.session_code)
        current_q = _question_payload(session.current_question)
        rs["status"] = session.state or "waiting"
        rs["active"] = bool(session.session_active)
        if session.state == QuizSession.STATE_STARTING:
            gs_payload = build_game_start_payload(session, first_question=session.current_question)
            rs["game_start_payload"] = gs_payload
            rs["countdown_started_at"] = gs_payload.get("started_at_ms")
            rs["topic"] = gs_payload.get("topic")
            rs["current_q"] = current_q
        else:
            rs["game_start_payload"] = None
            if session.state in ("question", "answer_reveal", "leaderboard", "closed"):
                existing_q = rs.get("current_q")
                if existing_q and current_q and existing_q.get("id") == current_q.get("id"):
                    rs["current_q"] = existing_q
                elif current_q and session.state == "question":
                    rs["current_q"] = self._shuffle_question_choices(current_q)
                else:
                    rs["current_q"] = current_q
                if session.state == "question" and current_q:
                    if not rs.get("counts") or not existing_q or existing_q.get("id") != current_q.get("id"):
                        counts = {str(c["id"]): 0 for c in current_q.get("choices", [])}
                        rs["counts"] = counts
                        rs["last_counts"] = dict(counts)
            else:
                rs["current_q"] = None
        if current_q:
            rs["last_q"] = rs.get("current_q") or current_q
        rs["duration"] = int(session.timer_duration_seconds or (current_q or {}).get("timer_seconds") or 20)
        rs["question_index"] = int(session.current_question_index or 0)

        if session.state == "question" and session.state_started_at:
            rs["question_start"] = int(session.state_started_at.timestamp() * 1000)
        elif session.state != "question":
            rs["question_start"] = None

        db_usernames = [
            participant.username
            for participant in session.participants.all().order_by("joined_at", "id")
        ]
        if db_usernames:
            rs["usernames"] = db_usernames

        just_promoted = bool((promoted or was_starting) and session.state == QuizSession.STATE_QUESTION and rs.get("current_q"))
        if just_promoted:
            countdown_task = rs.get("_countdown_task")
            if countdown_task and not countdown_task.done():
                countdown_task.cancel()
            rs["_countdown_task"] = None
        return just_promoted

    @sync_to_async
    def _validate_participant(self, username):
        try:
            session = QuizSession.objects.get(code=self.session_code)
            # If session hasn't started yet, allow anyone who has a DB participant record
            # (created by the HTTP join endpoint). If no record exists yet due to a race
            # condition, allow them through — the HTTP join already validated them.
            if not session.started:
                return True
            return Participant.objects.filter(
                session=session,
                username=username
            ).exists()
        except QuizSession.DoesNotExist:
            return False

    @sync_to_async
    def _update_avatar_db(self, username, avatar_id):
        try:
            session = QuizSession.objects.get(code=self.session_code)
            Participant.objects.filter(
                session=session, username=username
            ).update(avatar_id=avatar_id)
        except QuizSession.DoesNotExist:
            pass
    @sync_to_async 
    def _update_avatar_url_db(self, username, image_url):  # ← add here
        try:
           session = QuizSession.objects.get(code=self.session_code)
           Participant.objects.filter(
               session=session, username=username
           ).update(avatar_url=image_url)
        except QuizSession.DoesNotExist:
            pass
    
    @sync_to_async
    def _get_participants_with_avatars(self):
        try:
            session = QuizSession.objects.get(code=self.session_code)
            return [
                {"username": p.username, "avatar_id": p.avatar_id or 0, "avatar_url": p.avatar_url or "",}
                for p in Participant.objects.filter(session=session)
            ]
        except QuizSession.DoesNotExist:
            return []

    @sync_to_async
    def _create_participant_db(self, username, avatar_id):

        try:

            session = QuizSession.objects.get(
                code=self.session_code
            )

            participant, created = Participant.objects.get_or_create(
                session=session,
                username=username,
                defaults={
                    "avatar_id": avatar_id,
                    "score": 0
                },
            )
            if not created and participant.avatar_id != avatar_id:
                participant.avatar_id = avatar_id
                participant.save(update_fields=["avatar_id"])

        except QuizSession.DoesNotExist:
            pass

    async def _check_host_authorized(self, data=None):
        if self.is_host:
            return True
        token_key = ""
        if isinstance(data, dict):
            token_key = str(data.get("token") or "").strip()
        if token_key and await self._verify_host_token(token_key):
            self.is_host = True
            return True
        return False

    @sync_to_async
    def _verify_host_token(self, token_key):
        clean_token = str(token_key or "").strip()
        try:
            session = QuizSession.objects.only("id", "host_id").get(code=self.session_code)
        except QuizSession.DoesNotExist:
            return False
        if session.host_id is None:
            return True
        if not clean_token:
            return False
        token_obj = Token.objects.filter(key=clean_token).only("user_id").first()
        return bool(token_obj and token_obj.user_id == session.host_id)

    @sync_to_async
    def _has_answered(self, username, question_id):
        if not username or not question_id:
            return False
        try:
            session = QuizSession.objects.get(code=self.session_code)
            participant = Participant.objects.get(session=session, username=username)
            return AnswerRecord.objects.filter(
                participant=participant,
                question_id=question_id
            ).exists()
        except Exception:
            return False

    @sync_to_async
    def _remove_participant_db(self, username):

        try:

            session = QuizSession.objects.get(
                code=self.session_code
            )

            Participant.objects.filter(
                session=session,
                username=username
            ).delete()

        except QuizSession.DoesNotExist:
            pass

    # =====================================================
    # ANSWER SAVE
    # =====================================================
    async def _persist_answer_task(
        self,
        username,
        selected_choice_id,
        rt,
        question
    ):

        score_payload = await self._persist_answer(
            username,
            selected_choice_id,
            rt,
            question
        )
        if score_payload:
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "send_json",
                    "payload": {
                        "type": "score_update",
                        **score_payload,
                    }
                }
            )

    @sync_to_async
    def _persist_answer(
        self,
        username,
        selected_choice_id,
        rt,
        question
    ):

        try:
            q_id = question.get("id")
            if not q_id or not username:
                return None

            choice = Choice.objects.select_related("question").get(
                id=int(selected_choice_id)
            )
            if choice.question_id != int(q_id):
                return None

            with transaction.atomic():
                participant = (
                    Participant.objects.select_for_update()
                    .filter(session__code=self.session_code, username__iexact=username.strip())
                    .first()
                )
                if not participant:
                    return None

                if AnswerRecord.objects.filter(
                    participant=participant,
                    question_id=q_id,
                ).exists():
                    return None

                AnswerRecord.objects.create(
                    participant=participant,
                    question_id=q_id,
                    choice=choice,
                    correct=choice.is_correct,
                    response_time_ms=max(0, int(rt or 0)),
                )

                if choice.is_correct:
                    max_score = 1000
                    timer_ms = max(1000, int(question.get("timer_seconds", 30) or 30) * 1000)
                    time_fraction = min(max(0, int(rt or 0)) / timer_ms, 1.0)
                    score = max(100, int(max_score * (1 - 0.5 * time_fraction)))

                    Participant.objects.filter(pk=participant.pk).update(
                        score=F("score") + score,
                        total_response_time=F("total_response_time") + max(0, int(rt or 0)),
                    )
                    participant.refresh_from_db(fields=["score", "total_response_time"])
                    return {
                        "username": participant.username,
                        "score": participant.score or 0,
                        "avatar_id": participant.avatar_id or 0,
                    }

        except Exception:
            logger.exception("Failed persisting answer for session=%s user=%s", self.session_code, username)
        return None

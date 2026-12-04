from datetime import timedelta
from django.utils import timezone

COUNTDOWN_SECONDS = 5
COUNTDOWN_DURATION_MS = COUNTDOWN_SECONDS * 1000
GO_TRANSITION_MS = 650
TOTAL_START_DURATION_MS = COUNTDOWN_DURATION_MS + GO_TRANSITION_MS


def resolve_session_topic(session) -> str:
    if not session:
        return "Live Quiz"
    if session.current_quiz_set_id and getattr(session.current_quiz_set, "title", None):
        return session.current_quiz_set.title
    first_sqs = session.quiz_sets.select_related("quiz_set").order_by("order", "id").first()
    if first_sqs and first_sqs.quiz_set:
        return first_sqs.quiz_set.title
    return "Live Quiz"


def resolve_first_question(session):
    if not session:
        return None
    quiz_set = session.current_quiz_set
    if not quiz_set:
        first_sqs = session.quiz_sets.select_related("quiz_set").order_by("order", "id").first()
        quiz_set = first_sqs.quiz_set if first_sqs else None
    if not quiz_set:
        return None
    return quiz_set.questions.prefetch_related("choices").order_by("order", "id").first()


def build_game_start_payload(session, first_question=None, now=None):
    now = now or timezone.now()
    started_at = session.state_started_at or now
    started_at_ms = int(started_at.timestamp() * 1000)
    now_ms = int(now.timestamp() * 1000)
    elapsed_ms = max(0, now_ms - started_at_ms)

    countdown_remaining_ms = max(0, COUNTDOWN_DURATION_MS - elapsed_ms)
    total_remaining_ms = max(0, TOTAL_START_DURATION_MS - elapsed_ms)

    if first_question is None:
        first_question = session.current_question or resolve_first_question(session)

    return {
        "type": "game_start",
        "game_pin": session.code,
        "topic": resolve_session_topic(session),
        "countdown": COUNTDOWN_SECONDS,
        "question_id": first_question.id if first_question else session.current_question_id,
        "status": "starting",
        "started_at": started_at.isoformat(),
        "started_at_ms": started_at_ms,
        "server_time_ms": now_ms,
        "countdown_ms": COUNTDOWN_DURATION_MS,
        "go_ms": GO_TRANSITION_MS,
        "countdown_remaining_ms": countdown_remaining_ms,
        "total_remaining_ms": total_remaining_ms,
    }


def maybe_promote_expired_starting_session(session, now=None):
    """
    If a session has been in 'starting' past TOTAL_START_DURATION_MS (e.g. during
    pure HTTP polling or after reconnect with zero active WebSockets), promote it
    cleanly into active Question 1 with aligned start timing.
    Returns True if promoted.
    """
    if not session or session.state != "starting" or not session.state_started_at:
        return False

    now = now or timezone.now()
    elapsed_ms = int((now - session.state_started_at).total_seconds() * 1000)
    if elapsed_ms < TOTAL_START_DURATION_MS:
        return False

    first_q = session.current_question or resolve_first_question(session)
    if not first_q:
        return False

    question_started_at = session.state_started_at + timedelta(milliseconds=TOTAL_START_DURATION_MS)
    if question_started_at > now:
        question_started_at = now

    session.current_quiz_set = first_q.quiz
    session.current_question = first_q
    session.current_question_index = 0
    session.started = True
    session.session_active = True
    session.state = "question"
    session.timer_duration_seconds = int(first_q.timer_seconds or 20)
    session.state_started_at = question_started_at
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
    return True

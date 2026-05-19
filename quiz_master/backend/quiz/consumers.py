import json
import asyncio
import logging
import time

from channels.generic.websocket import AsyncWebsocketConsumer
from asgiref.sync import sync_to_async
from .models import QuizSession, Participant, Choice, Question, AnswerRecord

logger = logging.getLogger("quiz")

# In-memory runtime state keyed by session_code
runtime_sessions: dict = {}


def _init_session(code: str) -> dict:
    if code not in runtime_sessions:
        runtime_sessions[code] = {
            "current_q": None,
            "counts": {},
            "clients": set(),
            "usernames": set(),
            "duration": 20,
            "active": True,
            "timer_task": None,       # ← track active timer task
        }
    return runtime_sessions[code]


class QuizConsumer(AsyncWebsocketConsumer):

    # ── CONNECT / DISCONNECT ───────────────────────

    async def connect(self):
        self.session_code = self.scope["url_route"]["kwargs"]["session_code"]
        self.group_name = f"quiz_{self.session_code}"

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        rs = _init_session(self.session_code)
        rs["clients"].add(self.channel_name)

        # ── FIX: Send BOTH current question AND latest leaderboard to late-joiners
        if rs["current_q"]:
            await self._send({
                "type": "question",
                "question": rs["current_q"],
                "expires_in": rs["duration"],
            })

        # Always send current leaderboard snapshot on connect
        leaderboard = await self._get_leaderboard()
        if leaderboard:
            await self._send({"type": "leaderboard", "data": leaderboard})

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)
        rs = runtime_sessions.get(self.session_code)
        if rs:
            rs["clients"].discard(self.channel_name)

    # ── RECEIVE ────────────────────────────────────

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            logger.warning("QuizConsumer: invalid JSON from %s", self.channel_name)
            return

        if not isinstance(data, dict):
            return

        action = data.get("action", "")

        try:
            if action == "broadcast_question":
                await self._handle_broadcast_question(data)
            elif action == "answer":
                await self._handle_answer(data)
            elif action == "join":
                await self._handle_join(data)
            elif action == "leave":
                await self._handle_leave(data)
            elif action == "start_quiz":
                await self._handle_start_quiz()
            elif action == "end_quiz":
                await self._handle_end_quiz()
            elif action == "end_session":
                await self._handle_end_session()
            elif action == "next_question":
                await self._handle_next_question()
            elif action == "emoji_reaction":
                await self._handle_emoji_reaction(data)
            else:
                logger.debug("QuizConsumer: unknown action '%s'", action)
        except Exception:
            logger.exception("QuizConsumer: error handling action '%s'", action)

    # ── ACTION HANDLERS ────────────────────────────

    async def _handle_broadcast_question(self, data: dict):
        q = data.get("question")
        if not q or not isinstance(q, dict):
            return

        expires_in = int(data.get("expires_in", q.get("timer_seconds", 20)))
        counts = {str(c["id"]): 0 for c in q.get("choices", []) if "id" in c}

        rs = _init_session(self.session_code)

        # ── FIX: Cancel any existing timer before starting a new question
        if rs.get("timer_task") and not rs["timer_task"].done():
            rs["timer_task"].cancel()
            logger.info("QuizConsumer: cancelled previous timer for %s", self.session_code)

        # Set state BEFORE broadcasting so late-joiners see correct question
        rs["current_q"] = q
        rs["counts"] = counts
        rs["duration"] = expires_in

        await self._broadcast({
            "type": "question",
            "question": q,
            "expires_in": expires_in,
        })

        # ── FIX: Store task reference so it can be cancelled
        task = asyncio.create_task(self._close_question_after(expires_in))
        rs["timer_task"] = task

    async def _handle_answer(self, data: dict):
        raw_choice_id = data.get("selected_choice_id")
        if raw_choice_id is None:
            return

        choice_id = str(raw_choice_id)
        username = (data.get("username") or "").strip()
        response_time_ms = int(data.get("response_time_ms") or 0)

        rs = runtime_sessions.get(self.session_code)
        if not rs or not rs.get("current_q"):
            logger.warning(
                "QuizConsumer: answer received but no active question for session %s",
                self.session_code,
            )
            return

        if choice_id in rs["counts"]:
            rs["counts"][choice_id] += 1

        # ── FIX: await the persist and log any failure
        try:
            await self._persist_answer(
                username, choice_id, response_time_ms, rs["current_q"]
            )
        except Exception:
            logger.exception(
                "QuizConsumer: _persist_answer raised for user=%s", username
            )

        await self._broadcast({
            "type": "graph_update",
            "choice_id": choice_id,
            "counts": rs["counts"],
        })

    async def _handle_join(self, data: dict):
        username = (data.get("username") or "Guest").strip()
        avatar_id = int(data.get("avatar_id") or 0)

        is_valid = await self._validate_participant(username)
        if not is_valid:
            await self._send({
                "type": "join_denied",
                "message": "Please join through the proper flow.",
            })
            return

        await self._upsert_participant(username, avatar_id)

        rs = _init_session(self.session_code)
        rs["usernames"].add(username)

        await self._broadcast({
            "type": "lobby_update",
            "participants": sorted(rs["usernames"]),
        })
        await self._send({"type": "joined", "username": username})

        # ── FIX: If a question is already active, send it to this participant
        if rs["current_q"]:
            await self._send({
                "type": "question",
                "question": rs["current_q"],
                "expires_in": rs["duration"],
            })

    async def _handle_leave(self, data: dict):
        username = (data.get("username") or "").strip()
        if not username:
            return

        await self._remove_participant(username)

        rs = runtime_sessions.get(self.session_code)
        if rs:
            rs["usernames"].discard(username)
            await self._broadcast({
                "type": "lobby_update",
                "participants": sorted(rs["usernames"]),
            })

        await self._send({"type": "left", "username": username})

    async def _handle_start_quiz(self):
        rs = _init_session(self.session_code)
        rs["active"] = True
        await self._broadcast({"type": "quiz_started"})

    async def _handle_end_quiz(self):
        rs = runtime_sessions.get(self.session_code)
        if rs:
            counts = rs.get("counts", {})
            current_q = rs.get("current_q")
            await self._broadcast({"type": "question_ended", "counts": counts})
            await self._broadcast({
                "type": "quiz_ended",
                "question": current_q,
                "counts": counts,
            })
            rs["current_q"] = None
            rs["counts"] = {}

    async def _handle_end_session(self):
        # Cancel any running timer
        rs = runtime_sessions.get(self.session_code)
        if rs and rs.get("timer_task") and not rs["timer_task"].done():
            rs["timer_task"].cancel()

        # ── FIX: Wait for in-flight DB writes to commit before reading scores
        await asyncio.sleep(1.5)

        leaderboard = await self._get_leaderboard()
        logger.info(
            "QuizConsumer: end_session leaderboard for %s → %s",
            self.session_code,
            leaderboard,
        )

        await self._broadcast({"type": "leaderboard", "data": leaderboard})
        await self._broadcast({"type": "session_ended"})

        if rs:
            rs["active"] = False
            rs["current_q"] = None
            rs["counts"] = {}
            rs["timer_task"] = None

    async def _handle_next_question(self):
        rs = runtime_sessions.get(self.session_code)
        if rs:
            # Cancel timer if host manually moves to next question early
            if rs.get("timer_task") and not rs["timer_task"].done():
                rs["timer_task"].cancel()
            rs["current_q"] = None
            rs["counts"] = {}
            rs["timer_task"] = None
        await self._broadcast({"type": "next_question"})

    async def _handle_emoji_reaction(self, data: dict):
        # ── FIX: Accept both "emoji" and "emoji_display" keys, also forward
        #         sender's username so the host UI can display who reacted
        emoji = (
            data.get("emoji")
            or data.get("emoji_display")
            or data.get("reaction")
            or ""
        ).strip()
        username = (data.get("username") or "").strip()

        if not emoji:
            logger.debug("QuizConsumer: emoji_reaction missing emoji field, data=%s", data)
            return

        logger.info(
            "QuizConsumer: emoji_reaction from %s → %s in session %s",
            username, emoji, self.session_code,
        )

        # ── FIX: Broadcast to entire group so host receives it too
        await self._broadcast({
            "type": "emoji_reaction",
            "emoji": emoji,
            "username": username,
            "timestamp": int(time.time() * 1000),
        })

    # ── TIMER ──────────────────────────────────────

    async def _close_question_after(self, secs: int):
        try:
            await asyncio.sleep(secs)
        except asyncio.CancelledError:
            logger.info(
                "QuizConsumer: timer cancelled for session %s", self.session_code
            )
            return

        rs = runtime_sessions.get(self.session_code)
        if not rs:
            return

        # Snapshot counts before clearing
        final_counts = dict(rs.get("counts", {}))

        await self._broadcast({
            "type": "question_closed",
            "counts": final_counts,
        })

        # ── FIX: Give DB writes 1.5s to commit before reading leaderboard
        await asyncio.sleep(1.5)

        leaderboard = await self._get_leaderboard()
        logger.info(
            "QuizConsumer: auto-close leaderboard for %s → %s",
            self.session_code,
            leaderboard,
        )

        await self._broadcast({"type": "leaderboard", "data": leaderboard})

        rs["current_q"] = None
        rs["counts"] = {}
        rs["timer_task"] = None

    # ── CHANNEL LAYER HELPERS ──────────────────────

    async def _broadcast(self, payload: dict):
        await self.channel_layer.group_send(
            self.group_name,
            {"type": "send_json", "payload": payload},
        )

    async def _send(self, payload: dict):
        await self.send(text_data=json.dumps(payload))

    async def send_json(self, event: dict):
        payload = event.get("payload")
        if payload is not None:
            await self.send(text_data=json.dumps(payload))

    # ── DATABASE HELPERS ───────────────────────────

    @sync_to_async
    def _validate_participant(self, username: str) -> bool:
        try:
            session = QuizSession.objects.get(code=self.session_code)
            return Participant.objects.filter(
                session=session, username=username
            ).exists()
        except QuizSession.DoesNotExist:
            return False

    @sync_to_async
    def _upsert_participant(self, username: str, avatar_id: int = 0):
        try:
            session = QuizSession.objects.get(code=self.session_code)
            participant, created = Participant.objects.get_or_create(
                session=session,
                username=username,
                defaults={"avatar_id": avatar_id, "score": 0},
            )
            if not created:
                changed = False
                if participant.avatar_id != avatar_id:
                    participant.avatar_id = avatar_id
                    changed = True
                # ── FIX: Ensure score is never None for existing participants
                if participant.score is None:
                    participant.score = 0
                    changed = True
                if changed:
                    participant.save(update_fields=["avatar_id", "score"])
        except QuizSession.DoesNotExist:
            pass

    @sync_to_async
    def _remove_participant(self, username: str):
        try:
            session = QuizSession.objects.get(code=self.session_code)
            Participant.objects.filter(session=session, username=username).delete()
        except QuizSession.DoesNotExist:
            pass

    @sync_to_async
    def _persist_answer(
        self,
        username: str,
        choice_id_str: str,
        response_time_ms: int,
        question: dict,
    ):
        try:
            # Guard: choice_id must be a valid integer string
            if not choice_id_str or not choice_id_str.strip().lstrip("-").isdigit():
                logger.warning(
                    "QuizConsumer: invalid choice_id '%s'", choice_id_str
                )
                return

            choice_id = int(choice_id_str)
            session = QuizSession.objects.get(code=self.session_code)

            # ── FIX: Always default score to 0 so arithmetic never hits None
            participant, created = Participant.objects.get_or_create(
                session=session,
                username=username,
                defaults={"avatar_id": 0, "score": 0, "total_response_time": 0},
            )

            # ── FIX: Heal any existing None scores
            if participant.score is None:
                participant.score = 0
            if participant.total_response_time is None:
                participant.total_response_time = 0

            try:
                choice = Choice.objects.get(id=choice_id)
            except Choice.DoesNotExist:
                logger.warning(
                    "QuizConsumer: Choice id=%s not found", choice_id
                )
                return

            correct = bool(choice.is_correct)

            # Prevent duplicate answers for the same question
            q_id = question.get("id")
            if q_id:
                try:
                    q_obj = Question.objects.get(id=q_id)
                except Question.DoesNotExist:
                    logger.warning(
                        "QuizConsumer: Question id=%s not found", q_id
                    )
                    q_obj = None

                if q_obj:
                    if AnswerRecord.objects.filter(
                        participant=participant, question=q_obj
                    ).exists():
                        logger.debug(
                            "QuizConsumer: duplicate answer from %s for question %s",
                            username, q_id,
                        )
                        return  # already answered

                    AnswerRecord.objects.create(
                        participant=participant,
                        question=q_obj,
                        choice=choice,
                        correct=correct,
                        response_time_ms=response_time_ms,
                    )

            # ── FIX: Score calculation with explicit int casting
            if correct:
                delta = max(100, 1000 - int(response_time_ms / 50))
                participant.score = int(participant.score) + delta
                logger.info(
                    "QuizConsumer: +%d pts for %s (response=%dms) → total=%d",
                    delta, username, response_time_ms, participant.score,
                )
            else:
                logger.info(
                    "QuizConsumer: wrong answer from %s, no points awarded", username
                )

            participant.total_response_time = (
                int(participant.total_response_time) + response_time_ms
            )
            participant.save(update_fields=["score", "total_response_time"])

        except QuizSession.DoesNotExist:
            logger.warning(
                "QuizConsumer: session %s not found in _persist_answer",
                self.session_code,
            )
        except Exception:
            logger.exception(
                "QuizConsumer: _persist_answer failed for user=%s choice=%s",
                username,
                choice_id_str,
            )

    @sync_to_async
    def _get_leaderboard(self) -> list:
        try:
            results = [
                {"username": p.username, "score": p.score or 0}
                for p in Participant.objects.filter(
                    session__code=self.session_code
                ).order_by("-score")
            ]
            logger.info(
                "QuizConsumer: _get_leaderboard for %s → %s",
                self.session_code,
                results,
            )
            return results
        except Exception:
            logger.exception("QuizConsumer: _get_leaderboard failed")
            return []
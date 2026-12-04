import json
import os
import re
import socket
import urllib.error
import urllib.request

from .question_image_utils import DEFAULT_QUESTION_IMAGE

VALID_OPTION_KEYS = ("A", "B", "C", "D")


class GeminiGenerationError(Exception):
    """Domain error mapped cleanly to safe HTTP responses without exposing secrets."""

    def __init__(self, message: str, status_code: int = 502, error_code: str = "GEMINI_ERROR"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


def _get_gemini_api_key() -> str:
    return (
        os.getenv("GEMINI_API_KEY", "").strip()
        or os.getenv("GOOGLE_API_KEY", "").strip()
    )


def _get_candidate_models():
    configured = os.getenv("GEMINI_MODEL", "").strip()
    models = [configured] if configured else []
    for default_model in ("gemini-2.5-flash", "gemini-2.0-flash"):
        if default_model not in models:
            models.append(default_model)
    return models


def _normalize_stem(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(text or "").lower()).strip()


def _extract_gemini_text(payload: dict) -> str:
    if not isinstance(payload, dict):
        return ""
    candidates = payload.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        return ""
    first = candidates[0] if isinstance(candidates[0], dict) else {}
    content = first.get("content") if isinstance(first.get("content"), dict) else {}
    parts = content.get("parts")
    if not isinstance(parts, list):
        return ""
    texts = [str(p.get("text") or "") for p in parts if isinstance(p, dict) and p.get("text")]
    return "\n".join(texts).strip()


def _parse_and_validate_questions(
    raw_text: str,
    timer_seconds: int = 20,
    seen_stems: set = None,
):
    cleaned = (raw_text or "").strip()
    if not cleaned:
        raise GeminiGenerationError(
            "Gemini returned an empty response. Please try again.",
            status_code=502,
            error_code="GEMINI_EMPTY_RESPONSE",
        )

    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise GeminiGenerationError(
            "Gemini returned invalid JSON for quiz questions. Please try again.",
            status_code=502,
            error_code="GEMINI_INVALID_JSON",
        ) from exc

    if isinstance(data, dict):
        items = data.get("questions")
    elif isinstance(data, list):
        items = data
    else:
        items = None

    if not isinstance(items, list) or not items:
        raise GeminiGenerationError(
            "Gemini returned an incomplete question list. Please try again.",
            status_code=502,
            error_code="GEMINI_INCOMPLETE_RESPONSE",
        )

    stems = seen_stems if seen_stems is not None else set()
    validated = []

    for item in items:
        if not isinstance(item, dict):
            continue

        q_text = " ".join(str(item.get("question") or item.get("text") or "").split()).strip()
        if not q_text or len(q_text) > 600:
            continue

        stem = _normalize_stem(q_text)
        if not stem or stem in stems:
            continue

        raw_options = item.get("options")
        if not isinstance(raw_options, dict):
            continue

        normalized_options = {}
        distinct_texts = set()
        valid_options = True
        for letter in VALID_OPTION_KEYS:
            val = " ".join(str(raw_options.get(letter) or "").split()).strip()
            if not val or len(val) > 300:
                valid_options = False
                break
            lowered = val.lower()
            if lowered in distinct_texts:
                valid_options = False
                break
            distinct_texts.add(lowered)
            normalized_options[letter] = val

        if not valid_options or len(normalized_options) != 4:
            continue

        correct_letter = str(item.get("correct_answer") or "").strip().upper()
        if correct_letter not in VALID_OPTION_KEYS:
            continue

        explanation = " ".join(str(item.get("explanation") or "").split()).strip()
        if not explanation:
            explanation = f"The correct answer is {correct_letter}: {normalized_options[correct_letter]}."

        choices = [
            {
                "text": normalized_options[letter],
                "is_correct": letter == correct_letter,
            }
            for letter in VALID_OPTION_KEYS
        ]

        if sum(1 for c in choices if c["is_correct"]) != 1:
            continue

        stems.add(stem)
        validated.append(
            {
                "question": q_text,
                "text": q_text,
                "options": normalized_options,
                "correct_answer": correct_letter,
                "explanation": explanation,
                "timer_seconds": timer_seconds,
                "image": DEFAULT_QUESTION_IMAGE,
                "choices": choices,
            }
        )

    return validated


def _request_gemini_raw(prompt: str, api_key: str, timeout_seconds: int = 25) -> str:
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.55,
            },
        }
    ).encode("utf-8")

    candidate_models = _get_candidate_models()
    last_http_error = None

    for model in candidate_models:
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        )
        req = urllib.request.Request(
            endpoint,
            data=body,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
                raw_body = resp.read().decode("utf-8")
            payload = json.loads(raw_body)
            text = _extract_gemini_text(payload)
            if not text:
                raise GeminiGenerationError(
                    "Gemini returned an empty response. Please try again.",
                    status_code=502,
                    error_code="GEMINI_EMPTY_RESPONSE",
                )
            return text
        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="ignore")
            except Exception:
                err_body = ""
            lower_err = err_body.lower()

            if exc.code == 404:
                last_http_error = exc
                continue
            if exc.code in (401, 403) or "api_key_invalid" in lower_err or "api key" in lower_err:
                raise GeminiGenerationError(
                    "Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in your server environment.",
                    status_code=502,
                    error_code="GEMINI_INVALID_KEY",
                ) from exc
            if exc.code == 429 or "quota" in lower_err or "resource_exhausted" in lower_err:
                raise GeminiGenerationError(
                    "Gemini API quota or rate limit exceeded. Please wait and try again.",
                    status_code=429,
                    error_code="GEMINI_QUOTA_EXCEEDED",
                ) from exc
            if exc.code in (408, 504):
                raise GeminiGenerationError(
                    "Gemini API timed out while generating questions. Please try again.",
                    status_code=504,
                    error_code="GEMINI_TIMEOUT",
                ) from exc
            raise GeminiGenerationError(
                "Gemini API request failed. Please try again shortly.",
                status_code=502,
                error_code="GEMINI_UPSTREAM_ERROR",
            ) from exc
        except (TimeoutError, socket.timeout) as exc:
            raise GeminiGenerationError(
                "Gemini API request timed out. Please try again.",
                status_code=504,
                error_code="GEMINI_TIMEOUT",
            ) from exc
        except urllib.error.URLError as exc:
            reason = getattr(exc, "reason", None)
            if isinstance(reason, (TimeoutError, socket.timeout)):
                raise GeminiGenerationError(
                    "Gemini API request timed out. Please try again.",
                    status_code=504,
                    error_code="GEMINI_TIMEOUT",
                ) from exc
            raise GeminiGenerationError(
                "Network error while connecting to Google Gemini API.",
                status_code=502,
                error_code="GEMINI_NETWORK_ERROR",
            ) from exc
        except json.JSONDecodeError as exc:
            raise GeminiGenerationError(
                "Gemini returned an unreadable response payload.",
                status_code=502,
                error_code="GEMINI_INVALID_JSON",
            ) from exc

    raise GeminiGenerationError(
        "Configured Gemini model is unavailable. Verify GEMINI_MODEL on the server.",
        status_code=502,
        error_code="GEMINI_MODEL_UNAVAILABLE",
    ) from last_http_error


def _build_generation_prompt(
    topic: str,
    subject: str,
    count: int,
    difficulty: str,
    question_type: str = "MCQ",
    exclude_questions=None,
) -> str:
    exclusion_block = ""
    if exclude_questions:
        listed = "\n".join(f"- {q}" for q in exclude_questions[:20])
        exclusion_block = (
            "\nDo NOT repeat or closely paraphrase any of these already generated questions:\n"
            f"{listed}\n"
        )

    return (
        f"You are an expert quiz author. Generate exactly {count} unique, factually accurate "
        f"{question_type} multiple-choice quiz questions.\n"
        f"Subject: {subject}\n"
        f"Topic: {topic}\n"
        f"Difficulty: {difficulty}\n"
        f"{exclusion_block}\n"
        "Strict requirements:\n"
        f"- Output MUST contain exactly {count} items in the \"questions\" array.\n"
        "- Every question must have 4 distinct options keyed \"A\", \"B\", \"C\", and \"D\".\n"
        "- \"correct_answer\" must be exactly one of \"A\", \"B\", \"C\", or \"D\".\n"
        "- Include a concise 1-sentence \"explanation\" for the correct answer.\n"
        "- Return ONLY valid JSON matching this exact structure (no markdown fences, no commentary):\n"
        '{"questions":[{"question":"What is Python?","options":{"A":"Programming language",'
        '"B":"Database","C":"Operating system","D":"Browser"},"correct_answer":"A",'
        '"explanation":"Python is a programming language."}]}'
    )


def generate_questions_for_topic(
    topic: str,
    count: int = 5,
    difficulty: str = "medium",
    timer_seconds: int = 20,
    subject: str = "",
    question_type: str = "MCQ",
):
    api_key = _get_gemini_api_key()
    if not api_key:
        raise GeminiGenerationError(
            "Gemini API is not configured. Set GEMINI_API_KEY in backend/.env and restart the server.",
            status_code=503,
            error_code="GEMINI_NOT_CONFIGURED",
        )

    clean_topic = " ".join(str(topic or "").split()).strip()[:120]
    clean_subject = " ".join(str(subject or clean_topic).split()).strip()[:100] or clean_topic
    count = max(1, min(30, int(count)))
    timer_seconds = max(5, min(300, int(timer_seconds)))
    difficulty_norm = str(difficulty or "medium").strip().lower()
    if difficulty_norm not in {"easy", "medium", "hard", "mixed"}:
        difficulty_norm = "medium"
    qtype_norm = str(question_type or "MCQ").strip().upper() or "MCQ"

    seen_stems = set()
    collected = []

    prompt = _build_generation_prompt(
        topic=clean_topic,
        subject=clean_subject,
        count=count,
        difficulty=difficulty_norm,
        question_type=qtype_norm,
    )
    raw_text = _request_gemini_raw(prompt, api_key=api_key)
    collected.extend(
        _parse_and_validate_questions(
            raw_text,
            timer_seconds=timer_seconds,
            seen_stems=seen_stems,
        )
    )

    if len(collected) < count:
        remaining = count - len(collected)
        top_up_prompt = _build_generation_prompt(
            topic=clean_topic,
            subject=clean_subject,
            count=remaining,
            difficulty=difficulty_norm,
            question_type=qtype_norm,
            exclude_questions=[q["question"] for q in collected],
        )
        top_up_raw = _request_gemini_raw(top_up_prompt, api_key=api_key)
        collected.extend(
            _parse_and_validate_questions(
                top_up_raw,
                timer_seconds=timer_seconds,
                seen_stems=seen_stems,
            )
        )

    if len(collected) < count:
        raise GeminiGenerationError(
            f"Gemini returned {len(collected)} valid unique questions instead of {count}. Please try again.",
            status_code=502,
            error_code="GEMINI_INCOMPLETE_RESPONSE",
        )

    final_questions = collected[:count]
    return {
        "title": f"{clean_topic} Quiz",
        "topic": clean_topic,
        "subject": clean_subject,
        "difficulty": difficulty_norm,
        "question_type": qtype_norm,
        "count": len(final_questions),
        "source": "gemini",
        "questions": final_questions,
    }


def generate_questions_from_context(
    context_text: str,
    count: int = 8,
    timer_seconds: int = 20,
):
    api_key = _get_gemini_api_key()
    snippet = " ".join(str(context_text or "").split())[:6000]
    if not api_key or not snippet:
        return []

    prompt = (
        f"Based strictly on the following document text, generate {count} unique multiple-choice quiz questions.\n"
        "Each item in \"questions\" MUST have \"question\", \"options\" (keys A, B, C, D), "
        "\"correct_answer\" (one of A, B, C, D), and \"explanation\".\n"
        f"Document excerpt:\n{snippet}"
    )
    try:
        raw_text = _request_gemini_raw(prompt, api_key=api_key)
        return _parse_and_validate_questions(raw_text, timer_seconds=timer_seconds)[:count]
    except GeminiGenerationError:
        return []

DEFAULT_QUESTION_IMAGE = '/default-question-image.svg'


def resolve_question_image(value) -> str:
    """
    Returns a valid question image URL/data URI, falling back to the default
    Quiz Master question image whenever no custom image was uploaded.
    """
    if value is None:
        return DEFAULT_QUESTION_IMAGE
    cleaned = str(value).strip()
    if not cleaned:
        return DEFAULT_QUESTION_IMAGE
    return cleaned


def is_safe_question_image(value) -> bool:
    if value is None:
        return True
    cleaned = str(value).strip()
    if not cleaned:
        return True
    lower = cleaned.lower()
    if 'javascript:' in lower or 'vbscript:' in lower:
        return False
    return (
        cleaned == DEFAULT_QUESTION_IMAGE
        or lower.startswith('/default-question-image.svg')
        or lower.startswith('/media/')
        or lower.startswith('https://')
        or lower.startswith('http://')
        or lower.startswith('data:image/')
    )

export const participantKey = (participant) =>
  String(participant?.username || participant?.id || "").trim().toLowerCase();

export const normalizeParticipant = (participant) => {
  if (typeof participant === "string") {
    return { username: participant, score: 0, total_attended: 0, correct_count: 0, accuracy: 0 };
  }
  return {
    ...participant,
    username: participant?.username || "Unknown",
    avatar_id:
      participant?.avatar_id !== undefined && participant?.avatar_id !== null
        ? Number(participant.avatar_id)
        : undefined,
    score: Number(participant?.score ?? 0),
    total_attended: Number(participant?.total_attended ?? 0),
    correct_count: Number(participant?.correct_count ?? 0),
    accuracy: Number(participant?.accuracy ?? 0),
  };
};

export const mergeParticipants = (previous = [], incoming = []) => {
  const previousByKey = new Map(
    previous.map((participant) => [participantKey(participant), normalizeParticipant(participant)])
  );
  const mergedByKey = new Map();

  incoming.map(normalizeParticipant).forEach((participant) => {
    const key = participantKey(participant);
    if (!key) return;

    const existing = previousByKey.get(key) || {};

    const incomingAvatarId = participant.avatar_id;
    const existingAvatarId = existing.avatar_id;
    const resolvedAvatar =
      incomingAvatarId !== undefined && incomingAvatarId !== null && incomingAvatarId !== 0
        ? incomingAvatarId
        : existingAvatarId !== undefined && existingAvatarId !== null
        ? existingAvatarId
        : 0;

    const resolvedAvatarUrl =
      participant.avatar_url != null ? participant.avatar_url : (existing.avatar_url || undefined);

    mergedByKey.set(key, {
      ...existing,
      ...participant,
      avatar_id: resolvedAvatar,
      avatar_url: resolvedAvatarUrl,
      _avatarVersion:
        resolvedAvatarUrl && resolvedAvatarUrl !== existing.avatar_url
          ? Date.now()
          : existing._avatarVersion,
      score:
        participant.score !== undefined && participant.score !== null
          ? participant.score
          : existing.score ?? 0,
      total_attended:
        participant.total_attended !== undefined
          ? Number(participant.total_attended)
          : existing.total_attended ?? 0,
      correct_count:
        participant.correct_count !== undefined
          ? Number(participant.correct_count)
          : existing.correct_count ?? 0,
      accuracy:
        participant.accuracy !== undefined
          ? Number(participant.accuracy)
          : existing.accuracy ?? 0,
    });
  });

  return Array.from(mergedByKey.values());
};

export const upsertParticipant = (previous = [], participant) => {
  const normalized = normalizeParticipant(participant);
  const key = participantKey(normalized);
  if (!key) return previous;

  let found = false;
  const next = previous.map((item) => {
    if (participantKey(item) !== key) return item;
    found = true;
    return { ...item, ...normalized };
  });

  return found ? next : [...next, normalized];
};

export const removeParticipant = (previous = [], username) => {
  const key = String(username || "").trim().toLowerCase();
  return previous.filter((participant) => participantKey(participant) !== key);
};

export const updateParticipantAvatar = (previous = [], username, avatarId, avatarUrl = null) =>
  previous.map((participant) => {
    if (participantKey(participant) !== String(username || "").trim().toLowerCase())
      return participant;
    return {
      ...participant,
      avatar_id: Number(avatarId || 0),
      avatar_url: avatarUrl != null ? avatarUrl : participant.avatar_url,
      _avatarVersion:
        avatarUrl && avatarUrl !== participant.avatar_url ? Date.now() : participant._avatarVersion,
    };
  });

export const updateParticipantAvatarUrl = (previous = [], username, avatarUrl) =>
  previous.map((participant) =>
    participantKey(participant) === String(username || "").trim().toLowerCase()
      ? { ...participant, avatar_url: avatarUrl }
      : participant
  );

export const updateParticipantScore = (previous = [], payload = {}) =>
  previous.map((participant) =>
    participantKey(participant) === String(payload.username || "").trim().toLowerCase()
      ? {
          ...participant,
          score: Number(payload.score ?? participant.score ?? 0),
          avatar_id:
            payload.avatar_id !== undefined && payload.avatar_id !== null && payload.avatar_id !== 0
              ? payload.avatar_id
              : participant.avatar_id ?? 0,
          avatar_url: payload.avatar_url != null ? payload.avatar_url : participant.avatar_url,
          total_attended:
            payload.total_attended !== undefined
              ? Number(payload.total_attended)
              : participant.total_attended ?? 0,
          correct_count:
            payload.correct_count !== undefined
              ? Number(payload.correct_count)
              : participant.correct_count ?? 0,
          accuracy:
            payload.accuracy !== undefined
              ? Number(payload.accuracy)
              : participant.accuracy ?? 0,
        }
      : participant
  );
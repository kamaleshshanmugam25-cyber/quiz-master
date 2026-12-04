const DEFAULT_COUNTDOWN_MS = 5000;
const DEFAULT_GO_MS = 650;

export function computeCountdownDeadlines(gameStart, nowMs = Date.now()) {
  if (!gameStart) return null;
  const fallbackCountdownMs =
    Number(gameStart.countdown) > 0
      ? Number(gameStart.countdown) * 1000
      : DEFAULT_COUNTDOWN_MS;
  const countdownMs = Number(gameStart.countdown_ms) || fallbackCountdownMs;
  const goMs = Number(gameStart.go_ms) || DEFAULT_GO_MS;

  let countdownRemainingMs;
  let totalRemainingMs;

  if (
    gameStart.countdown_remaining_ms !== undefined &&
    gameStart.total_remaining_ms !== undefined
  ) {
    countdownRemainingMs = Math.max(0, Number(gameStart.countdown_remaining_ms));
    totalRemainingMs = Math.max(0, Number(gameStart.total_remaining_ms));
  } else {
    const startedAtMs = Number(gameStart.started_at_ms) || nowMs;
    const serverNowMs = Number(gameStart.server_time_ms) || nowMs;
    const clientServerOffset = nowMs - serverNowMs;
    const adjustedStartMs = startedAtMs + clientServerOffset;
    const elapsedMs = Math.max(0, nowMs - adjustedStartMs);
    countdownRemainingMs = Math.max(0, countdownMs - elapsedMs);
    totalRemainingMs = Math.max(0, countdownMs + goMs - elapsedMs);
  }

  return {
    countdownDeadlineMs: nowMs + countdownRemainingMs,
    finishDeadlineMs: nowMs + totalRemainingMs,
    countdownMs,
    goMs,
    startedAtMs: Number(gameStart.started_at_ms) || nowMs,
  };
}

export function getCountdownPhaseState(deadlines, nowMs = Date.now()) {
  if (!deadlines) {
    return {
      beat: Math.max(1, Math.round(DEFAULT_COUNTDOWN_MS / 1000)),
      isGo: false,
      isFinished: false,
      remainingCountdownMs: DEFAULT_COUNTDOWN_MS,
      remainingTotalMs: DEFAULT_COUNTDOWN_MS + DEFAULT_GO_MS,
    };
  }
  const remainingCountdownMs = Math.max(0, deadlines.countdownDeadlineMs - nowMs);
  const remainingTotalMs = Math.max(0, deadlines.finishDeadlineMs - nowMs);

  if (remainingCountdownMs > 0) {
    const totalSeconds = Math.max(1, Math.round(deadlines.countdownMs / 1000));
    const beat = Math.min(totalSeconds, Math.max(1, Math.ceil(remainingCountdownMs / 1000)));
    return {
      beat,
      isGo: false,
      isFinished: false,
      remainingCountdownMs,
      remainingTotalMs,
    };
  }

  return {
    beat: "GO!",
    isGo: true,
    isFinished: remainingTotalMs <= 0,
    remainingCountdownMs: 0,
    remainingTotalMs,
  };
}

export function playCountdownTone(beat) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const isGo = beat === "GO!";
    const freqMap = { 5: 349.23, 4: 392.0, 3: 440, 2: 523.25, 1: 659.25 };
    osc.type = isGo ? "triangle" : "sine";
    osc.frequency.setValueAtTime(isGo ? 784 : freqMap[beat] || 440, ctx.currentTime);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    }

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(isGo ? 0.14 : 0.09, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isGo ? 0.32 : 0.18));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (isGo ? 0.34 : 0.2));
    osc.onended = () => {
      try {
        ctx.close();
      } catch {}
    };
  } catch {
    // Audio playback disabled or unsupported in headless environment
  }
}

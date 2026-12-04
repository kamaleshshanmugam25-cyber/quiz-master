import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Radio, Sparkles, UserCheck } from "lucide-react";
import LiveAvatar from "./LiveAvatar";
import {
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  usePlayerBackgroundTheme,
} from "../backgroundThemes";
import {
  computeCountdownDeadlines,
  getCountdownPhaseState,
  playCountdownTone,
} from "../utils/countdownSync";

const FLOATING_PARTICLES = [
  { top: "12%", left: "10%", size: 10, color: "#0194B4", duration: 6.2 },
  { top: "20%", left: "82%", size: 14, color: "#F4BE38", duration: 7.4 },
  { top: "74%", left: "14%", size: 12, color: "#98E8DE", duration: 6.8 },
  { top: "82%", left: "86%", size: 11, color: "#0194B4", duration: 7.1 },
  { top: "48%", left: "6%", size: 8, color: "#F4BE38", duration: 5.9 },
  { top: "42%", left: "92%", size: 9, color: "#98E8DE", duration: 6.5 },
  { top: "28%", left: "32%", size: 6, color: "#98E8DE", duration: 5.4 },
  { top: "68%", left: "68%", size: 7, color: "#F4BE38", duration: 6.1 },
];

function getCountdownSyncKey(gameStart) {
  if (!gameStart) return "";
  if (gameStart.started_at_ms !== undefined && gameStart.started_at_ms !== null) {
    return [
      gameStart.started_at_ms,
      gameStart.question_id ?? "",
      gameStart.countdown_ms ?? "",
      gameStart.go_ms ?? "",
    ].join(":");
  }
  return [
    gameStart.question_id ?? "",
    gameStart.countdown_ms ?? "",
    gameStart.go_ms ?? "",
    gameStart.countdown_remaining_ms ?? "",
    gameStart.total_remaining_ms ?? "",
  ].join(":");
}

export default function GameStartCountdown({
  gameStart,
  playerName,
  playerAvatarSrc,
  onComplete,
  subtitle = "Get ready to test your knowledge!",
  theme = null,
}) {
  const { theme: fallbackTheme } = usePlayerBackgroundTheme(null, gameStart?.game_pin || "");
  const activeTheme = theme || fallbackTheme;
  const isDarkTheme = Boolean(activeTheme?.isDark);
  const overlayStyle = getThemeOverlayStyle(activeTheme);
  const syncKey = getCountdownSyncKey(gameStart);
  const [deadlines, setDeadlines] = useState(() =>
    computeCountdownDeadlines(gameStart)
  );
  const [phaseState, setPhaseState] = useState(() =>
    getCountdownPhaseState(computeCountdownDeadlines(gameStart))
  );

  const lastBeatRef = useRef(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const prevSyncKeyRef = useRef(syncKey);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (syncKey === prevSyncKeyRef.current) return;
    prevSyncKeyRef.current = syncKey;
    const nextDeadlines = computeCountdownDeadlines(gameStart);
    setDeadlines(nextDeadlines);
    setPhaseState(getCountdownPhaseState(nextDeadlines));
    completedRef.current = false;
  }, [syncKey, gameStart]);

  useEffect(() => {
    if (!deadlines) return;

    const tick = () => {
      const next = getCountdownPhaseState(deadlines, Date.now());
      setPhaseState((prev) => {
        if (
          prev.beat === next.beat &&
          prev.isGo === next.isGo &&
          prev.isFinished === next.isFinished
        ) {
          return prev;
        }
        return next;
      });
      if (next.isFinished && !completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current?.();
      }
    };

    tick();
    const timerId = setInterval(tick, 50);
    return () => clearInterval(timerId);
  }, [deadlines]);

  useEffect(() => {
    if (phaseState.beat !== lastBeatRef.current) {
      lastBeatRef.current = phaseState.beat;
      playCountdownTone(phaseState.beat);
    }
  }, [phaseState.beat]);

  const beatKey = useMemo(() => String(phaseState.beat), [phaseState.beat]);

  return (
    <motion.div
      data-testid="game-start-countdown"
      data-theme-id={activeTheme?.id || "ocean-gold"}
      initial={{ opacity: 0 }}
      animate={{ opacity: phaseState.isFinished ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      style={{
        minHeight: "100vh",
        width: "100%",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "28px 20px",
        boxSizing: "border-box",
        ...getThemeBackgroundStyle(activeTheme, "lobby"),
        color: activeTheme?.headingColor || "#102A3A",
        fontFamily:
          "'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, sans-serif",
      }}
    >
      {overlayStyle && <div aria-hidden="true" style={overlayStyle} />}

      {!activeTheme?.isPureImage && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "-14%",
            left: "50%",
            transform: "translateX(-50%)",
            width: 820,
            height: 520,
            background: `radial-gradient(ellipse at center, ${
              activeTheme?.auroraSecondary || "rgba(244, 190, 56, 0.18)"
            } 0%, ${
              activeTheme?.auroraPrimary || "rgba(1, 148, 180, 0.16)"
            } 50%, transparent 75%)`,
            filter: "blur(42px)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Subtle Ambient Animated Particles */}
      {FLOATING_PARTICLES.map((p, idx) => (
        <motion.div
          key={idx}
          aria-hidden="true"
          animate={{
            y: [0, -18, 0],
            opacity: isDarkTheme ? [0.25, 0.72, 0.25] : [0.18, 0.45, 0.18],
            scale: [0.9, 1.2, 0.9],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{
            position: "absolute",
            top: p.top,
            left: p.left,
            width: p.size,
            height: p.size,
            borderRadius: "50%",
            background: p.color,
            boxShadow: `0 0 18px ${p.color}`,
            pointerEvents: "none",
          }}
        />
      ))}

      {/* Quick Energy Flash on GO */}
      <AnimatePresence>
        {phaseState.isGo && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0.65, scale: 0.55 }}
            animate={{ opacity: 0, scale: 2.1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            style={{
              position: "absolute",
              width: 340,
              height: 340,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(244,190,56,0.55) 0%, rgba(1,148,180,0.35) 50%, transparent 72%)",
              pointerEvents: "none",
            }}
          />
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{
          opacity: phaseState.isFinished ? 0 : 1,
          y: phaseState.isFinished ? -8 : 0,
          scale: phaseState.isFinished ? 0.98 : 1,
        }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          maxWidth: 680,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 20,
        }}
      >
        {/* Top Live Badge */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 16px",
            borderRadius: 99,
            background: isDarkTheme
              ? "rgba(1, 148, 180, 0.2)"
              : "rgba(255, 255, 255, 0.88)",
            border: isDarkTheme
              ? "1.5px solid rgba(152, 232, 222, 0.5)"
              : "1.5px solid rgba(1, 148, 180, 0.35)",
            boxShadow: isDarkTheme
              ? "0 0 22px rgba(1, 148, 180, 0.35)"
              : "0 8px 22px rgba(1, 148, 180, 0.14)",
          }}
        >
          <Radio size={14} color={isDarkTheme ? "#F4BE38" : "#0194B4"} />
          <span
            style={{
              fontSize: 11,
              fontFamily: "'DM Mono', monospace",
              fontWeight: 900,
              letterSpacing: 2.4,
              textTransform: "uppercase",
              color: isDarkTheme ? "#98E8DE" : "#01738D",
            }}
          >
            QUIZ STARTING
          </span>
          {gameStart?.game_pin && (
            <span
              style={{
                fontSize: 11,
                fontFamily: "'DM Mono', monospace",
                fontWeight: 900,
                padding: "1px 8px",
                borderRadius: 99,
                background: "#F4BE38",
                color: "#0A1929",
              }}
            >
              PIN {gameStart.game_pin}
            </span>
          )}
        </motion.div>

        {/* Glowing First Quiz Topic Announcement */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          style={{ width: "100%" }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.8,
              textTransform: "uppercase",
              color: isDarkTheme ? "#F4BE38" : "#D97706",
              marginBottom: 8,
            }}
          >
            <Sparkles size={13} color={isDarkTheme ? "#F4BE38" : "#D97706"} />
            <span>Up Next</span>
          </div>

          <h1
            data-testid="countdown-topic-title"
            style={{
              margin: 0,
              fontSize: "clamp(26px, 5vw, 44px)",
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              color: activeTheme?.headingColor || "#102A3A",
              textShadow: isDarkTheme
                ? "0 0 24px rgba(1, 148, 180, 0.72), 0 0 44px rgba(244, 190, 56, 0.25)"
                : "0 2px 14px rgba(1, 148, 180, 0.14)",
            }}
          >
            {gameStart?.topic || "Live Quiz"}
          </h1>

          <p
            style={{
              margin: "10px auto 0",
              maxWidth: 460,
              fontSize: "clamp(13px, 2.2vw, 16px)",
              fontWeight: 600,
              color: activeTheme?.subtextColor || "#334155",
            }}
          >
            {subtitle}
          </p>
        </motion.div>

        {/* Synchronized Center Countdown Stage */}
        <div
          style={{
            position: "relative",
            width: 196,
            height: 196,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "6px 0",
          }}
        >
          <motion.div
            key={`pulse-${beatKey}`}
            aria-hidden="true"
            initial={{ opacity: 0.55, scale: 0.9 }}
            animate={{ opacity: 0, scale: 1.42 }}
            transition={{ duration: 0.75, ease: "easeOut" }}
            style={{
              position: "absolute",
              inset: 8,
              borderRadius: "50%",
              border: phaseState.isGo
                ? "2.5px solid #F4BE38"
                : "2px solid rgba(1, 148, 180, 0.55)",
              pointerEvents: "none",
            }}
          />

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 8,
              borderRadius: "50%",
              border: phaseState.isGo
                ? "3.5px solid #F4BE38"
                : isDarkTheme
                ? "2.5px solid rgba(152, 232, 222, 0.75)"
                : "3px solid #01738D",
              background: phaseState.isGo
                ? "linear-gradient(145deg, #0194B4 0%, #07566B 100%)"
                : isDarkTheme
                ? "radial-gradient(circle, rgba(1, 148, 180, 0.28) 0%, rgba(6, 20, 35, 0.85) 75%)"
                : "linear-gradient(145deg, #0194B4 0%, #01738D 100%)",
              boxShadow: phaseState.isGo
                ? "0 0 42px rgba(244, 190, 56, 0.55), inset 0 0 24px rgba(244, 190, 56, 0.25)"
                : "0 16px 38px rgba(1, 148, 180, 0.35), inset 0 0 24px rgba(255, 255, 255, 0.16)",
            }}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={beatKey}
              data-testid="countdown-beat-value"
              initial={{ opacity: 0, scale: 0.72, y: 12 }}
              animate={{
                opacity: 1,
                scale: [0.72, 1.08, 1],
                y: [12, -2, 0],
              }}
              exit={{
                opacity: 0,
                scale: 1.18,
                y: -12,
                transition: { duration: 0.18, ease: "easeIn" },
              }}
              transition={{ duration: 0.28, times: [0, 0.6, 1], ease: "easeOut" }}
              style={{
                position: "relative",
                zIndex: 2,
                fontFamily: "'Outfit', 'DM Mono', sans-serif",
                fontWeight: 900,
                fontSize: phaseState.isGo
                  ? "clamp(48px, 10vw, 66px)"
                  : "clamp(72px, 14vw, 102px)",
                lineHeight: 1,
                letterSpacing: phaseState.isGo ? "0.06em" : "-0.02em",
                color: phaseState.isGo ? "#F4BE38" : "#FFFFFF",
                textShadow: phaseState.isGo
                  ? "0 0 24px rgba(244, 190, 56, 0.85)"
                  : "0 4px 18px rgba(7, 86, 107, 0.45)",
                userSelect: "none",
              }}
            >
              {phaseState.beat}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Player Identity Card with Live Avatar */}
        {playerName && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.35 }}
            data-testid="countdown-player-card"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "10px 20px 10px 12px",
              borderRadius: 99,
              background: isDarkTheme
                ? "rgba(255, 255, 255, 0.08)"
                : "rgba(255, 255, 255, 0.92)",
              backdropFilter: "blur(10px)",
              border: isDarkTheme
                ? "1.5px solid rgba(152, 232, 222, 0.38)"
                : "1.5px solid rgba(1, 148, 180, 0.28)",
              boxShadow: isDarkTheme
                ? "0 10px 28px rgba(0, 0, 0, 0.32)"
                : "0 10px 28px rgba(1, 148, 180, 0.14)",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                border: "2.5px solid #F4BE38",
                background: "#FFFFFF",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              <LiveAvatar
                src={playerAvatarSrc || `${process.env.PUBLIC_URL}/Avatars/Professional.png`}
                alt={playerName}
                size={56}
                mood="cheer"
                seed={playerName}
                interactive={false}
              />
            </div>

            <div style={{ textAlign: "left" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  color: isDarkTheme ? "#98E8DE" : "#01738D",
                }}
              >
                <UserCheck size={11} />
                <span>Player Ready</span>
              </div>
              <div
                data-testid="countdown-player-name"
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: activeTheme?.headingColor || "#102A3A",
                  lineHeight: 1.25,
                }}
              >
                {playerName}
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}

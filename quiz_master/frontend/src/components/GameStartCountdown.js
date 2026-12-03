import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Radio, Sparkles, UserCheck } from "lucide-react";
import LiveAvatar from "./LiveAvatar";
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

export default function GameStartCountdown({
  gameStart,
  playerName,
  playerAvatarSrc,
  onComplete,
  subtitle = "Get ready to test your knowledge!",
}) {
  const [deadlines, setDeadlines] = useState(() =>
    computeCountdownDeadlines(gameStart)
  );
  const [phaseState, setPhaseState] = useState(() =>
    getCountdownPhaseState(computeCountdownDeadlines(gameStart))
  );

  const lastBeatRef = useRef(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const nextDeadlines = computeCountdownDeadlines(gameStart);
    setDeadlines(nextDeadlines);
    setPhaseState(getCountdownPhaseState(nextDeadlines));
    completedRef.current = false;
  }, [
    gameStart?.started_at_ms,
    gameStart?.countdown_remaining_ms,
    gameStart?.total_remaining_ms,
    gameStart?.question_id,
    gameStart,
  ]);

  useEffect(() => {
    if (!deadlines) return;

    const tick = () => {
      const next = getCountdownPhaseState(deadlines, Date.now());
      setPhaseState(next);
      if (next.isFinished && !completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    };

    tick();
    const timerId = setInterval(tick, 50);
    return () => clearInterval(timerId);
  }, [deadlines, onComplete]);

  useEffect(() => {
    if (phaseState.beat !== lastBeatRef.current) {
      lastBeatRef.current = phaseState.beat;
      playCountdownTone(phaseState.beat);
    }
  }, [phaseState.beat]);

  const beatKey = useMemo(() => String(phaseState.beat), [phaseState.beat]);

  return (
    <div
      data-testid="game-start-countdown"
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
        background:
          "radial-gradient(circle at 22% 18%, rgba(1, 148, 180, 0.28) 0%, transparent 48%), radial-gradient(circle at 82% 82%, rgba(244, 190, 56, 0.18) 0%, transparent 45%), linear-gradient(155deg, #040E1A 0%, #07192B 52%, #0A253D 100%)",
        color: "#FFFFFF",
        fontFamily:
          "'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, sans-serif",
      }}
    >
      {/* Subtle Ambient Animated Particles */}
      {FLOATING_PARTICLES.map((p, idx) => (
        <motion.div
          key={idx}
          aria-hidden="true"
          animate={{
            y: [0, -18, 0],
            opacity: [0.25, 0.72, 0.25],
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

      <div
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
            background: "rgba(1, 148, 180, 0.2)",
            border: "1.5px solid rgba(152, 232, 222, 0.5)",
            boxShadow: "0 0 22px rgba(1, 148, 180, 0.35)",
          }}
        >
          <Radio size={14} color="#F4BE38" />
          <span
            style={{
              fontSize: 11,
              fontFamily: "'DM Mono', monospace",
              fontWeight: 900,
              letterSpacing: 2.4,
              textTransform: "uppercase",
              color: "#98E8DE",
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
              color: "#F4BE38",
              marginBottom: 8,
            }}
          >
            <Sparkles size={13} color="#F4BE38" />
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
              color: "#FFFFFF",
              textShadow:
                "0 0 24px rgba(1, 148, 180, 0.72), 0 0 44px rgba(244, 190, 56, 0.25)",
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
              color: "#CBD5E1",
            }}
          >
            {subtitle}
          </p>
        </motion.div>

        {/* Synchronized Center Countdown Stage */}
        <div
          style={{
            position: "relative",
            width: 190,
            height: 190,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "6px 0",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 8,
              borderRadius: "50%",
              border: phaseState.isGo
                ? "3px solid #F4BE38"
                : "2.5px solid rgba(1, 148, 180, 0.75)",
              background: phaseState.isGo
                ? "radial-gradient(circle, rgba(244, 190, 56, 0.28) 0%, rgba(1, 148, 180, 0.16) 70%)"
                : "radial-gradient(circle, rgba(1, 148, 180, 0.25) 0%, rgba(6, 20, 35, 0.85) 75%)",
              boxShadow: phaseState.isGo
                ? "0 0 50px rgba(244, 190, 56, 0.65), inset 0 0 26px rgba(244, 190, 56, 0.3)"
                : "0 0 42px rgba(1, 148, 180, 0.5), inset 0 0 24px rgba(152, 232, 222, 0.2)",
            }}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={beatKey}
              data-testid="countdown-beat-value"
              initial={{ opacity: 0, scale: 0.5, rotate: -10 }}
              animate={{
                opacity: 1,
                scale: [0.5, 1.3, 1],
                rotate: [-10, 4, 0],
              }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.42, times: [0, 0.55, 1], ease: "easeOut" }}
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
                  ? "0 0 28px rgba(244, 190, 56, 0.9)"
                  : "0 0 28px rgba(152, 232, 222, 0.85)",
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
              background: "rgba(255, 255, 255, 0.08)",
              backdropFilter: "blur(10px)",
              border: "1.5px solid rgba(152, 232, 222, 0.38)",
              boxShadow: "0 10px 28px rgba(0, 0, 0, 0.32)",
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
                  color: "#98E8DE",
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
                  color: "#FFFFFF",
                  lineHeight: 1.25,
                }}
              >
                {playerName}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

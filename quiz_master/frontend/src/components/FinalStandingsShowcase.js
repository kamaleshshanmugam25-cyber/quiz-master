import React, { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  BrainCircuit,
  CheckCircle2,
  Home,
  Trophy,
  RotateCcw,
  User,
  Star,
  Sparkles,
  Zap,
  Award,
  Clock,
  Target,
  Crown,
  Medal,
} from "lucide-react";
import { MOTION_EASE } from "./PageTransition";
import LiveAvatar from "./LiveAvatar";
import {
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  useBackgroundTheme,
} from "../backgroundThemes";

export const PODIUM_REVEAL_TOTAL_MS = 5000;

export function getPodiumRevealSchedule(participantCount = 0) {
  const activeCount = participantCount >= 3 ? 3 : participantCount === 2 ? 2 : 1;
  const steps =
    activeCount === 3 ? [1, 2, 3] : activeCount === 2 ? [2, 3] : [3];
  const stepIntervalMs = Math.round(PODIUM_REVEAL_TOTAL_MS / activeCount);
  return {
    totalMs: PODIUM_REVEAL_TOTAL_MS,
    activeCount,
    steps,
    stepIntervalMs,
    stepDurationSec: stepIntervalMs / 1000,
  };
}

const PODIUM_THEMES = {
  1: {
    tierLabel: "1ST",
    width: 224,
    height: 162,
    avatarSize: 88,
    border: "#F4BE38",
    ringBg: "conic-gradient(from 0deg, #FFF7CC, #F4BE38, #D99A12, #FDE047, #FFF7CC)",
    pedestalBg: "linear-gradient(180deg, #FFE48A 0%, #F4BE38 42%, #D48F0A 100%)",
    pedestalTop: "linear-gradient(180deg, #FFFDF0 0%, #FFE694 60%, #F4BE38 100%)",
    pedestalBorder: "#C88A0B",
    cardBg: "rgba(255, 252, 238, 0.95)",
    cardBorder: "#F4BE38",
    scoreBg: "linear-gradient(135deg, #102A3A 0%, #07566B 100%)",
    scoreText: "#FDE047",
    bannerText: "#102A3A",
    badgeBg: "rgba(255, 255, 255, 0.28)",
    badgeBorder: "rgba(255, 255, 255, 0.68)",
    glow: "0 18px 38px -10px rgba(244, 190, 56, 0.55), 0 10px 26px rgba(16, 42, 58, 0.14)",
    shineDelay: "0s",
    motionDelay: 0.22,
  },
  2: {
    tierLabel: "2ND",
    width: 184,
    height: 118,
    avatarSize: 70,
    border: "#94A3B8",
    ringBg: "conic-gradient(from 0deg, #FFFFFF, #CBD5E1, #64748B, #E2E8F0, #FFFFFF)",
    pedestalBg: "linear-gradient(180deg, #F8FAFC 0%, #CBD5E1 46%, #94A3B8 100%)",
    pedestalTop: "linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 65%, #CBD5E1 100%)",
    pedestalBorder: "#94A3B8",
    cardBg: "rgba(255, 255, 255, 0.94)",
    cardBorder: "#94A3B8",
    scoreBg: "linear-gradient(135deg, #0194B4 0%, #01738D 100%)",
    scoreText: "#FFFFFF",
    bannerText: "#102A3A",
    badgeBg: "rgba(255, 255, 255, 0.34)",
    badgeBorder: "rgba(255, 255, 255, 0.72)",
    glow: "0 14px 30px -10px rgba(100, 116, 139, 0.36), 0 8px 20px rgba(16, 42, 58, 0.10)",
    shineDelay: "1.1s",
    motionDelay: 0.12,
  },
  3: {
    tierLabel: "3RD",
    width: 176,
    height: 94,
    avatarSize: 64,
    border: "#D98A4E",
    ringBg: "conic-gradient(from 0deg, #FDE2C8, #D98A4E, #9A5218, #F3B37A, #FDE2C8)",
    pedestalBg: "linear-gradient(180deg, #F5BB85 0%, #CE7B3B 50%, #9E551C 100%)",
    pedestalTop: "linear-gradient(180deg, #FFF0DF 0%, #F5BB85 65%, #D98A4E 100%)",
    pedestalBorder: "#A3581E",
    cardBg: "rgba(255, 248, 240, 0.94)",
    cardBorder: "#D98A4E",
    scoreBg: "linear-gradient(135deg, #7C3F12 0%, #9E551C 100%)",
    scoreText: "#FFF3E0",
    bannerText: "#102A3A",
    badgeBg: "rgba(255, 255, 255, 0.24)",
    badgeBorder: "rgba(255, 255, 255, 0.58)",
    glow: "0 14px 28px -10px rgba(158, 85, 28, 0.34), 0 8px 20px rgba(16, 42, 58, 0.10)",
    shineDelay: "2.2s",
    motionDelay: 0.04,
  },
};

function formatTimeTaken(ms, hasActivity) {
  const num = Number(ms);
  if (!Number.isFinite(num) || num <= 0) {
    return hasActivity ? "00:00" : "--:--";
  }
  const totalSec = Math.max(0, Math.round(num / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatCorrectAnswers(p) {
  if (p?.correct_answers === undefined || p?.correct_answers === null) {
    return "—";
  }
  const correct = Number(p.correct_answers) || 0;
  const total = Number(p.total_questions) || 0;
  return total > 0 ? `${correct} / ${total}` : `${correct}`;
}

function getParticipantStatus(p) {
  const active =
    Number(p?.answered_count || 0) > 0 ||
    Number(p?.score || 0) > 0 ||
    Number(p?.total_response_time || 0) > 0;
  if (active) {
    return {
      label: "Qualified",
      bg: "#DCFCE7",
      color: "#15803D",
      border: "#BBF7D0",
    };
  }
  return {
    label: "Joined",
    bg: "#F1F5F9",
    color: "#64748B",
    border: "#E2E8F0",
  };
}

const STAGE_SHAPES = [
  { id: 1, top: "14%", left: "6%", Icon: Star, color: "#F4BE38", size: 22, dur: "7.5s", delay: "0s", depth: 18 },
  { id: 2, top: "24%", left: "14%", Icon: Zap, color: "#0194B4", size: 20, dur: "8.2s", delay: "1.1s", depth: 26 },
  { id: 3, top: "16%", left: "84%", Icon: Sparkles, color: "#F4BE38", size: 24, dur: "6.8s", delay: "0.4s", depth: 22 },
  { id: 4, top: "28%", left: "91%", Icon: Trophy, color: "#0194B4", size: 22, dur: "9.0s", delay: "1.7s", depth: 16 },
  { id: 5, top: "48%", left: "4%", Icon: Award, color: "#01738D", size: 24, dur: "8.5s", delay: "0.9s", depth: 24 },
  { id: 6, top: "54%", left: "93%", Icon: Star, color: "#F4BE38", size: 20, dur: "7.2s", delay: "2.0s", depth: 20 },
  { id: 7, top: "74%", left: "7%", Icon: Sparkles, color: "#0194B4", size: 22, dur: "8.8s", delay: "0.6s", depth: 15 },
  { id: 8, top: "78%", left: "88%", Icon: Zap, color: "#D99A12", size: 21, dur: "7.9s", delay: "1.4s", depth: 25 },
  { id: 9, top: "10%", left: "26%", Icon: Sparkles, color: "#0194B4", size: 17, dur: "6.4s", delay: "2.2s", depth: 14 },
  { id: 10, top: "11%", left: "73%", Icon: Star, color: "#D99A12", size: 18, dur: "7.1s", delay: "0.8s", depth: 14 },
];

const STAGE_RISING_SPARKLES = [
  { id: 1, left: "8%", size: 8, color: "#F4BE38", dur: "9s", delay: "-1s", drift: "18px" },
  { id: 2, left: "14%", size: 6, color: "#0194B4", dur: "11s", delay: "-4.5s", drift: "-14px" },
  { id: 3, left: "20%", size: 9, color: "#FDE047", dur: "8.4s", delay: "-2.2s", drift: "22px" },
  { id: 4, left: "26%", size: 7, color: "#06B6D4", dur: "10.2s", delay: "-6.8s", drift: "-16px" },
  { id: 5, left: "32%", size: 6, color: "#F4BE38", dur: "9.6s", delay: "-3.1s", drift: "12px" },
  { id: 6, left: "38%", size: 8, color: "#0194B4", dur: "11.5s", delay: "-7.4s", drift: "-20px" },
  { id: 7, left: "44%", size: 7, color: "#10B981", dur: "8.8s", delay: "-0.8s", drift: "16px" },
  { id: 8, left: "56%", size: 8, color: "#F4BE38", dur: "9.4s", delay: "-5.2s", drift: "-18px" },
  { id: 9, left: "62%", size: 6, color: "#0194B4", dur: "10.8s", delay: "-2.9s", drift: "14px" },
  { id: 10, left: "68%", size: 9, color: "#FDE047", dur: "8.6s", delay: "-6.1s", drift: "-22px" },
  { id: 11, left: "74%", size: 7, color: "#06B6D4", dur: "10.4s", delay: "-1.7s", drift: "16px" },
  { id: 12, left: "80%", size: 6, color: "#F4BE38", dur: "9.2s", delay: "-4.8s", drift: "-14px" },
  { id: 13, left: "86%", size: 8, color: "#0194B4", dur: "11.2s", delay: "-7.9s", drift: "18px" },
  { id: 14, left: "92%", size: 7, color: "#10B981", dur: "8.9s", delay: "-3.6s", drift: "-16px" },
];

const BURST_ANGLES = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];

/**
 * Shared Final Standings presentation with a 3D Top-3 podium,
 * a Rank 4+ detail table, real-data summary metrics, and session actions.
 */
export default function FinalStandingsShowcase({
  participants = [],
  getAvatarSrc,
  onJoinAnother,
  onGoHome,
  currentUsername = "",
  revealStep = 3,
  headerSlot = null,
  middleSlot = null,
  footerSlot = null,
  yourRowRef = null,
  backgroundTheme = null,
}) {
  const { theme: activeBgTheme } = useBackgroundTheme(backgroundTheme);
  const shouldReduceMotion = useReducedMotion();
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [clickBursts, setClickBursts] = useState([]);

  const handleStageMouseMove = useCallback((e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  }, []);

  const handleStageClick = useCallback((e) => {
    if (e.target.closest("button, a, table, input, select")) return;
    const id = Date.now() + Math.random();
    setClickBursts((prev) => [...prev.slice(-6), { id, x: e.clientX, y: e.clientY }]);
    setTimeout(() => {
      setClickBursts((prev) => prev.filter((b) => b.id !== id));
    }, 850);
  }, []);
  const [localRevealStep, setLocalRevealStep] = useState(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const replayTimersRef = useRef([]);
  const isSteppedByCallerRef = useRef(revealStep < 3);
  if (revealStep < 3) {
    isSteppedByCallerRef.current = true;
  }

  useEffect(() => {
    return () => {
      replayTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  const sortedList = Array.isArray(participants) ? participants : [];
  const [first, second, third] = sortedList;
  const remainingList = sortedList.slice(3);

  const effectiveRevealStep = localRevealStep !== null ? localRevealStep : revealStep;

  // Reveal sequence always follows 3 -> 2 -> 1 order (skipping absent ranks cleanly).
  const placeSequence = useMemo(() => {
    const seq = [];
    if (sortedList.length >= 3) seq.push(3);
    if (sortedList.length >= 2) seq.push(2);
    if (sortedList.length >= 1) seq.push(1);
    return seq;
  }, [sortedList.length]);




  const revealSchedule = useMemo(
    () => getPodiumRevealSchedule(sortedList.length),
    [sortedList.length]
  );

  const handleReplayReveal = useCallback(() => {
    replayTimersRef.current.forEach(clearTimeout);
    replayTimersRef.current = [];
    if (!placeSequence.length) return;

    const { steps, stepIntervalMs, totalMs } = revealSchedule;
    setReplayNonce((n) => n + 1);
    setLocalRevealStep(0);

    steps.forEach((stepVal, idx) => {
      const t = setTimeout(() => {
        setLocalRevealStep(stepVal);
      }, 60 + idx * stepIntervalMs);
      replayTimersRef.current.push(t);
    });

    const settleTimer = setTimeout(() => {
      setLocalRevealStep(null);
    }, 60 + totalMs);
    replayTimersRef.current.push(settleTimer);
  }, [placeSequence.length, revealSchedule]);

  const totalCount = sortedList.length;
  const topScore =
    totalCount > 0
      ? Math.max(...sortedList.map((item) => Number(item?.score) || 0), 1)
      : 1;

  const isPodiumVisible = (place) => {
    if (effectiveRevealStep >= 3) return true;
    if (place === 3) return effectiveRevealStep >= 1;
    if (place === 2) return effectiveRevealStep >= 2;
    return effectiveRevealStep >= 3;
  };

  const activeStepCallout =
    effectiveRevealStep === 1 && sortedList.length >= 3
      ? "3RD PLACE REVEAL"
      : effectiveRevealStep === 2 && sortedList.length >= 2
        ? "2ND PLACE REVEAL"
        : null;

  const renderPodiumColumn = (player, place) => {
    if (!player) return null;
    const theme = PODIUM_THEMES[place];
    const isChamp = place === 1;
    const visible = isPodiumVisible(place);
    const seqIndex = Math.max(0, placeSequence.indexOf(place));
    const useStagger = !isSteppedByCallerRef.current && localRevealStep === null;
    const stepDelay = shouldReduceMotion
      ? 0
      : useStagger
        ? seqIndex * revealSchedule.stepDurationSec
        : 0;
    const animDuration = shouldReduceMotion ? 0.08 : revealSchedule.stepDurationSec;
    const avatarUrl = getAvatarSrc ? getAvatarSrc(player) : null;
    const isYou =
      currentUsername &&
      player?.username?.toLowerCase().trim() === currentUsername;
    const hasActivity =
      Number(player?.answered_count || 0) > 0 ||
      Number(player?.score || 0) > 0 ||
      Number(player?.total_response_time || 0) > 0;
    const showStats =
      player?.correct_answers !== undefined && player?.correct_answers !== null;

    return (
      <motion.div
        key={`podium-${place}-${player.id || player.username}-${replayNonce}`}
        data-testid={`podium-col-${place}`}
        data-zoom-order={seqIndex + 1}
        className={`qm-podium-col qm-podium-${place}`}
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 42, scale: 0.22 }}
        animate={
          visible
            ? shouldReduceMotion
              ? { opacity: 1 }
              : {
                  opacity: [0, 1, 1, 1, 1],
                  scale: isChamp
                    ? [0.22, 1.24, 1.18, 0.96, 1]
                    : [0.24, 1.16, 1.11, 0.97, 1],
                  y: [42, -14, -10, 3, 0],
                }
            : shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 42, scale: 0.22 }
        }
        transition={{
          duration: visible ? animDuration : 0.16,
          delay: visible ? stepDelay : 0,
          times: visible && !shouldReduceMotion ? [0, 0.28, 0.68, 0.88, 1] : undefined,
          ease: MOTION_EASE,
        }}
        style={{
          width: theme.width,
          maxWidth: sortedList.length === 1 ? 240 : "33%",
          transformOrigin: "center bottom",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          zIndex: isChamp ? 5 : 3,
        }}
      >
        {/* Spotlight Zoom Halo Ring */}
        {!shouldReduceMotion && visible && (
          <motion.div
            aria-hidden="true"
            data-testid={`podium-zoom-halo-${place}`}
            initial={{ opacity: 0, scale: 0.45 }}
            animate={{
              opacity: [0, 0.85, 0.65, 0],
              scale: [0.45, 1.32, 1.14, 0.92],
            }}
            transition={{
              duration: animDuration,
              delay: stepDelay,
              times: [0, 0.28, 0.7, 1],
              ease: MOTION_EASE,
            }}
            style={{
              position: "absolute",
              top: 6,
              width: theme.avatarSize + 54,
              height: theme.avatarSize + 54,
              borderRadius: "50%",
              background: isChamp
                ? "radial-gradient(circle, rgba(244, 190, 56, 0.55) 0%, rgba(244, 190, 56, 0) 72%)"
                : place === 2
                  ? "radial-gradient(circle, rgba(148, 163, 184, 0.48) 0%, rgba(148, 163, 184, 0) 72%)"
                  : "radial-gradient(circle, rgba(217, 138, 78, 0.48) 0%, rgba(217, 138, 78, 0) 72%)",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
        )}
        {/* Avatar Headpiece + Crown / Medal */}
        <div
          style={{
            position: "relative",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            zIndex: 4,
          }}
        >
          {/* Floating Crown for 1st Place */}
          {isChamp ? (
            <div
              className="qm-podium-anim"
              style={{
                width: 38,
                height: 38,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #FFF7CC 0%, #F4BE38 100%)",
                border: "2px solid #FFFFFF",
                boxShadow: "0 6px 18px rgba(244, 190, 56, 0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: -8,
                zIndex: 6,
                animation: "qmCrownFloat 2.8s ease-in-out infinite",
              }}
            >
              <Crown size={20} color="#92400E" strokeWidth={2.4} />
            </div>
          ) : (
            <div style={{ height: 14 }} />
          )}

          {/* Avatar Ring */}
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              className={`qm-podium-avatar qm-podium-avatar-${place}`}
              style={{
                position: "relative",
                width: theme.avatarSize,
                height: theme.avatarSize,
                borderRadius: "50%",
                padding: 3.5,
                background: theme.ringBg,
                boxShadow: theme.glow,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 3,
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  background: "#FFFFFF",
                  border: "2.5px solid #FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <LiveAvatar
                  src={avatarUrl}
                  alt={player.username || ""}
                  size={theme.avatarSize}
                  mood={isChamp ? "cheer" : place === 2 ? "smile" : "wave"}
                  badgePosition={isChamp ? "top-right" : "top-left"}
                  seed={player.username || place}
                  interactive={false}
                />
              </div>

              {!isChamp && (
                <div
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: place === 2 ? "#F1F5F9" : "#FFF0DF",
                    border: `2px solid ${theme.border}`,
                    boxShadow: "0 3px 10px rgba(16, 42, 58, 0.16)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 5,
                  }}
                >
                  <Medal
                    size={13}
                    color={place === 2 ? "#475569" : "#9A5218"}
                    strokeWidth={2.4}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Borderless Nameplate & Score Lockup */}
          <div
            className="qm-podium-ribbon"
            style={{
              marginTop: 6,
              width: "100%",
              background: "transparent",
              border: "none",
              padding: "2px 6px",
              textAlign: "center",
              boxShadow: "none",
              zIndex: 4,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 5,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                maxWidth: "100%",
              }}
            >
              <span
                className="qm-podium-ribbon-name"
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontWeight: 900,
                  fontSize: isChamp ? 16 : 14,
                  color: activeBgTheme.headingColor,
                  textShadow: activeBgTheme.isDark ? "0 2px 10px rgba(0, 0, 0, 0.55)" : "none",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {player.username || "—"}
              </span>
              {isYou && (
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 900,
                    fontFamily: "'DM Mono', monospace",
                    color: "#FFFFFF",
                    background: "#0194B4",
                    borderRadius: 99,
                    padding: "1.5px 7px",
                    flexShrink: 0,
                  }}
                >
                  YOU
                </span>
              )}
            </div>

            <div
              className="qm-podium-score"
              style={{
                background: theme.scoreBg,
                color: theme.scoreText,
                borderRadius: 99,
                padding: isChamp ? "3px 14px" : "2.5px 12px",
                fontFamily: "'DM Mono', monospace",
                fontWeight: 900,
                fontSize: isChamp ? 14 : 12.5,
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                boxShadow: "0 4px 12px rgba(16, 42, 58, 0.22)",
              }}
            >
              {isChamp && <Trophy size={12} color="#FDE047" strokeWidth={2.5} />}
              <span>{Number(player.score ?? 0).toLocaleString()} pts</span>
            </div>

            {showStats && (
              <div
                className="qm-podium-stats"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  flexWrap: "wrap",
                  fontSize: 10.5,
                  fontFamily: "'DM Mono', monospace",
                  fontWeight: 700,
                  color: activeBgTheme.subtextColor,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <Target size={10} color={activeBgTheme.accentColor} strokeWidth={2.4} />
                  {formatCorrectAnswers(player)}
                </span>
                <span style={{ opacity: 0.4 }}>·</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                  <Clock size={10} color={activeBgTheme.accentColor} strokeWidth={2.4} />
                  {formatTimeTaken(player?.total_response_time, hasActivity)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Single Unified Pedestal Block */}
        <div
          className={`qm-podium-block-${place}`}
          style={{
            width: "100%",
            height: theme.height,
            marginTop: 10,
            background: theme.pedestalBg,
            border: `1.5px solid ${theme.pedestalBorder}`,
            borderBottom: "none",
            borderRadius: "16px 16px 0 0",
            boxShadow: `${theme.glow}, inset 0 8px 14px rgba(255, 255, 255, 0.50)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            position: "relative",
            overflow: "hidden",
            zIndex: 3,
          }}
        >
          {/* Animated Diagonal Gloss Sheen */}
          <div
            className="qm-podium-anim"
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(115deg, transparent 25%, rgba(255, 255, 255, 0.34) 48%, transparent 72%)",
              transform: "translateX(-120%)",
              animation: `qmPodiumShine 4.5s ${theme.shineDelay} ease-in-out infinite`,
              pointerEvents: "none",
            }}
          />

          {/* Rank Medallion */}
          <div
            className="qm-podium-num-ring"
            style={{
              position: "relative",
              zIndex: 2,
              width: isChamp ? 64 : 52,
              height: isChamp ? 64 : 52,
              borderRadius: "50%",
              background: theme.badgeBg,
              border: `2px solid ${theme.badgeBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow:
                "0 8px 18px rgba(16, 42, 58, 0.16), inset 0 2px 6px rgba(255, 255, 255, 0.45)",
            }}
          >
            <span
              className="qm-podium-num"
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: isChamp ? 34 : 26,
                fontWeight: 900,
                color: "#FFFFFF",
                textShadow: "0 2px 8px rgba(16, 42, 58, 0.32)",
              }}
            >
              {place}
            </span>
          </div>

          {/* Tier Label Chip */}
          <span
            style={{
              position: "relative",
              zIndex: 2,
              fontSize: 10.5,
              fontFamily: "'DM Mono', monospace",
              fontWeight: 900,
              letterSpacing: "0.14em",
              color: "#FFFFFF",
              background: "rgba(16, 42, 58, 0.22)",
              border: "1px solid rgba(255, 255, 255, 0.35)",
              borderRadius: 99,
              padding: "2px 10px",
            }}
          >
            {theme.tierLabel}
          </span>
        </div>
      </motion.div>
    );
  };

  return (
    <div
      data-testid="final-standings-root"
      data-theme-id={activeBgTheme.id}
      onMouseMove={handleStageMouseMove}
      onClick={handleStageClick}
      style={{
        minHeight: "100vh",
        width: "100%",
        ...getThemeBackgroundStyle(activeBgTheme, "page"),
        position: "relative",
        overflowX: "hidden",
        paddingBottom: 56,
        fontFamily: "'DM Sans', sans-serif",
        color: activeBgTheme.headingColor,
      }}
    >
      <style>{`
        @keyframes qmStageFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg) scale(1); }
          50% { transform: translateY(-14px) rotate(8deg) scale(1.08); }
        }
        @keyframes qmSpotlightSweep {
          0%, 100% { opacity: 0.48; transform: translateX(-50%) scaleX(1); }
          50% { opacity: 0.72; transform: translateX(-50%) scaleX(1.06); }
        }
        @keyframes qmRingPulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.42; }
          50% { transform: translate(-50%, -50%) scale(1.04); opacity: 0.7; }
        }
        @keyframes qmBurstRipple {
          0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.95; }
          100% { transform: translate(-50%, -50%) scale(1.9); opacity: 0; }
        }
        @keyframes qmBurstRay {
          0% { transform: rotate(var(--ang)) translateY(-8px) scaleY(0.6); opacity: 1; }
          100% { transform: rotate(var(--ang)) translateY(-48px) scaleY(1.2); opacity: 0; }
        }
        @keyframes qmCrownFloat {
          0%, 100% { transform: translateY(0px) rotate(-4deg); }
          50% { transform: translateY(-5px) rotate(4deg); }
        }
        @keyframes qmChampionAura {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes qmPodiumShine {
          0%, 35% { transform: translateX(-125%); }
          75%, 100% { transform: translateX(135%); }
        }
        @keyframes qmBeamSweepLeft {
          0%, 100% { transform: rotate(-16deg) scaleX(0.95); opacity: 0.45; }
          50% { transform: rotate(8deg) scaleX(1.08); opacity: 0.78; }
        }
        @keyframes qmBeamSweepRight {
          0%, 100% { transform: rotate(16deg) scaleX(0.95); opacity: 0.45; }
          50% { transform: rotate(-8deg) scaleX(1.08); opacity: 0.78; }
        }
        @keyframes qmRingSpinSlow {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes qmRingSpinRev {
          from { transform: translate(-50%, -50%) rotate(360deg); }
          to { transform: translate(-50%, -50%) rotate(0deg); }
        }
        @keyframes qmRiseSparkle {
          0% { transform: translateY(15vh) translateX(0px) scale(0.5); opacity: 0; }
          15% { opacity: 0.85; }
          80% { opacity: 0.65; }
          100% { transform: translateY(-95vh) translateX(var(--drift, 16px)) scale(1.25); opacity: 0; }
        }
        @keyframes qmStageAurora {
          0%, 100% { transform: translate(0px, 0px) scale(1); opacity: 0.55; }
          50% { transform: translate(var(--ax, 24px), var(--ay, -16px)) scale(1.1); opacity: 0.9; }
        }
        @keyframes qmRibbonWave {
          0%, 100% { transform: translateX(0px) translateY(0px); }
          50% { transform: translateX(-1.5%) translateY(6px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .qm-podium-anim {
            animation: none !important;
          }
        }
        .qm-standings-mobile-list { display: none; }
        .qm-standings-row {
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
        }
        @media (max-width: 640px) {
          .qm-final-nav { padding: 14px 14px 0 !important; }
          .qm-final-main { padding: 14px 12px 0 !important; }
          .qm-final-divider-line { width: 28px !important; }
          .qm-podium-stage { gap: 6px !important; margin-top: 14px !important; }
          .qm-podium-col { min-width: 0 !important; max-width: none !important; }
          .qm-podium-1 { flex: 1.18 1 0 !important; width: auto !important; max-width: 138px !important; }
          .qm-podium-2, .qm-podium-3 { flex: 1 1 0 !important; width: auto !important; max-width: 112px !important; }
          .qm-podium-avatar-1 { width: 58px !important; height: 58px !important; }
          .qm-podium-avatar-2, .qm-podium-avatar-3 { width: 46px !important; height: 46px !important; }
          .qm-podium-ribbon { min-width: 0 !important; width: 100% !important; max-width: 100% !important; padding: 6px 8px !important; border-radius: 12px !important; }
          .qm-podium-ribbon-name { font-size: 12px !important; }
          .qm-podium-score { font-size: 11px !important; padding: 2px 9px !important; }
          .qm-podium-stats { font-size: 9.5px !important; gap: 4px !important; }
          .qm-podium-block-1 { height: 116px !important; }
          .qm-podium-block-2 { height: 92px !important; }
          .qm-podium-block-3 { height: 76px !important; }
          .qm-podium-num-ring { width: 44px !important; height: 44px !important; }
          .qm-podium-num { font-size: 24px !important; }
          .qm-standings-card { padding: 0 !important; background: transparent !important; border: none !important; box-shadow: none !important; }
          .qm-standings-table-wrap { display: none !important; }
          .qm-standings-mobile-list { display: flex !important; flex-direction: column; gap: 8px; }
        }
      `}</style>

      {/* Playable Game-Show Stage Background Layers */}
      <div
        data-testid="stage-animated-bg"
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          overflow: "hidden",
        }}
      >
        {getThemeOverlayStyle(activeBgTheme) && (
          <div aria-hidden="true" style={getThemeOverlayStyle(activeBgTheme)} />
        )}

        {/* Subtle Arena Grid Pattern */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${activeBgTheme.gridDotColor} 1.2px, transparent 1.2px)`,
            backgroundSize: "32px 32px",
            opacity: 0.45,
          }}
        />

        {!activeBgTheme.isPureImage && (
          <>
            {/* Ambient Drifting Aurora Glows */}
            <div
              className="qm-podium-anim"
              style={{
                position: "absolute",
                top: "-12%",
                left: "-6%",
                width: 460,
                height: 460,
                borderRadius: "50%",
                background: `radial-gradient(circle, ${activeBgTheme.auroraPrimary} 0%, transparent 70%)`,
                animation: "qmStageAurora 13s ease-in-out infinite",
                "--ax": "28px",
                "--ay": "18px",
              }}
            />
            <div
              className="qm-podium-anim"
              style={{
                position: "absolute",
                top: "8%",
                right: "-8%",
                width: 480,
                height: 480,
                borderRadius: "50%",
                background: `radial-gradient(circle, ${activeBgTheme.auroraSecondary} 0%, transparent 70%)`,
                animation: "qmStageAurora 15s -4s ease-in-out infinite",
                "--ax": "-26px",
                "--ay": "20px",
              }}
            />
          </>
        )}

        {/* Animated Stage Spotlight Beams (Center + Dual Sweeping Corner Beams) */}
        <div
          className="qm-podium-anim"
          style={{
            position: "absolute",
            top: "-10%",
            left: "50%",
            width: "920px",
            height: "75vh",
            background: `conic-gradient(from 165deg at 50% 0%, transparent 0deg, ${activeBgTheme.spotlightBeamLeft} 16deg, ${activeBgTheme.spotlightBeamRight} 28deg, ${activeBgTheme.spotlightBeamLeft} 40deg, transparent 58deg)`,
            filter: "blur(18px)",
            animation: "qmSpotlightSweep 5.5s ease-in-out infinite",
          }}
        />
        <div
          className="qm-podium-anim"
          style={{
            position: "absolute",
            top: "-14%",
            left: "14%",
            width: 280,
            height: "88vh",
            background: `linear-gradient(180deg, ${activeBgTheme.spotlightBeamLeft} 0%, transparent 100%)`,
            clipPath: "polygon(35% 0%, 65% 0%, 100% 100%, 0% 100%)",
            transformOrigin: "top center",
            filter: "blur(14px)",
            animation: "qmBeamSweepLeft 8s ease-in-out infinite",
          }}
        />
        <div
          className="qm-podium-anim"
          style={{
            position: "absolute",
            top: "-14%",
            right: "14%",
            width: 280,
            height: "88vh",
            background: `linear-gradient(180deg, ${activeBgTheme.spotlightBeamRight} 0%, transparent 100%)`,
            clipPath: "polygon(35% 0%, 65% 0%, 100% 100%, 0% 100%)",
            transformOrigin: "top center",
            filter: "blur(14px)",
            animation: "qmBeamSweepRight 8.5s -2s ease-in-out infinite",
          }}
        />

        {/* Rotating Concentric Celebration Arena Rings Behind Podium */}
        {[380, 560, 740].map((dim, idx) => (
          <div
            key={dim}
            className="qm-podium-anim"
            style={{
              position: "absolute",
              top: "33%",
              left: "50%",
              width: dim,
              height: dim,
              borderRadius: "50%",
              border:
                idx === 1
                  ? `1.5px dashed ${activeBgTheme.ringSecondary}`
                  : `1.5px dashed ${activeBgTheme.ringPrimary}`,
              animation: `${idx % 2 === 0 ? "qmRingSpinSlow" : "qmRingSpinRev"} ${34 + idx * 14}s linear infinite`,
            }}
          />
        ))}

        {/* Rising Celebration Sparkles & Glowing Bokeh Particles */}
        {STAGE_RISING_SPARKLES.map((sp) => (
          <span
            key={`sparkle-${sp.id}`}
            className="qm-podium-anim"
            style={{
              position: "absolute",
              bottom: "-10%",
              left: sp.left,
              width: sp.size,
              height: sp.size,
              borderRadius: "50%",
              background: sp.color,
              boxShadow: `0 0 12px ${sp.color}, 0 0 22px ${sp.color}66`,
              animation: `qmRiseSparkle ${sp.dur} ${sp.delay} linear infinite`,
              "--drift": sp.drift,
            }}
          />
        ))}

        {!activeBgTheme.isPureImage && (
          /* Sweeping Ocean Teal & Gold Side / Bottom Stage Ribbons */
          <svg
            viewBox="0 0 1440 500"
            preserveAspectRatio="none"
            className="qm-podium-anim"
            style={{
              position: "absolute",
              bottom: 0,
              left: "-2%",
              width: "104%",
              height: "52vh",
              maxWidth: "none",
              transform: `translate3d(${parallax.x * -10}px, ${parallax.y * -6}px, 0)`,
              transition: "transform 0.25s ease-out",
              animation: "qmRibbonWave 10s ease-in-out infinite",
            }}
          >
            <defs>
              <linearGradient id="qmRibbonTeal" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={activeBgTheme.ribbonTealStart} stopOpacity="0.88" />
                <stop offset="50%" stopColor={activeBgTheme.ribbonTealMid} stopOpacity="0.55" />
                <stop offset="100%" stopColor={activeBgTheme.ribbonTealStart} stopOpacity="0.88" />
              </linearGradient>
              <linearGradient id="qmRibbonGold" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={activeBgTheme.ribbonGold} stopOpacity="0.92" />
                <stop offset="50%" stopColor={activeBgTheme.ribbonGoldMid} stopOpacity="0.30" />
                <stop offset="100%" stopColor={activeBgTheme.ribbonGold} stopOpacity="0.92" />
              </linearGradient>
            </defs>
            {/* Left & Right sweeping wings */}
            <path
              d="M0,40 C160,210 380,290 720,275 C1060,260 1280,190 1440,35 L1440,500 L0,500 Z"
              fill="url(#qmRibbonTeal)"
              fillOpacity="0.32"
            />
            <path
              d="M0,120 C220,280 500,320 760,300 C1040,280 1260,235 1440,105 L1440,500 L0,500 Z"
              fill={activeBgTheme.ribbonTealMid}
              fillOpacity="0.18"
            />
            <path
              d="M0,210 C310,335 580,340 780,335 C1040,330 1260,285 1440,180 L1440,210 C1250,315 1030,355 780,360 C550,365 290,355 0,245 Z"
              fill="url(#qmRibbonGold)"
            />
            <path
              d="M0,390 C360,445 720,350 1120,425 C1280,455 1380,415 1440,395 L1440,500 L0,500 Z"
              fill={activeBgTheme.ribbonTealMid}
              fillOpacity="0.22"
            />
          </svg>
        )}

        {/* Parallax Floating Quiz Vector Icons */}
        {STAGE_SHAPES.map(({ id, top, left, Icon, color, size, dur, delay, depth }) => (
          <div
            key={id}
            style={{
              position: "absolute",
              top,
              left,
              transform: `translate3d(${parallax.x * depth}px, ${parallax.y * depth}px, 0)`,
              transition: "transform 0.25s ease-out",
            }}
          >
            <div
              style={{
                width: size + 16,
                height: size + 16,
                borderRadius: 14,
                background: "rgba(255, 255, 255, 0.72)",
                border: `1.5px solid ${color}44`,
                boxShadow: `0 6px 18px ${color}24`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                animation: `qmStageFloat ${dur} ${delay} ease-in-out infinite`,
              }}
            >
              <Icon size={size} color={color} strokeWidth={2.2} />
            </div>
          </div>
        ))}

        {/* Interactive Click Firework Bursts */}
        {clickBursts.map((b) => (
          <div
            key={b.id}
            style={{
              position: "fixed",
              left: b.x,
              top: b.y,
              pointerEvents: "none",
              zIndex: 9,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                border: "3px solid #F4BE38",
                boxShadow: "0 0 18px rgba(1, 148, 180, 0.55)",
                animation: "qmBurstRipple 0.75s ease-out forwards",
              }}
            />
            {BURST_ANGLES.map((deg, idx) => (
              <div
                key={deg}
                style={{
                  position: "absolute",
                  left: -2,
                  top: -5,
                  width: 4,
                  height: 12,
                  borderRadius: 99,
                  background: idx % 2 === 0 ? "#F4BE38" : "#0194B4",
                  "--ang": `${deg}deg`,
                  animation: "qmBurstRay 0.7s ease-out forwards",
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Top Navigation Bar */}
      <div
        className="qm-final-nav"
        style={{
          position: "relative",
          zIndex: 4,
          maxWidth: 1120,
          margin: "0 auto",
          padding: "20px 24px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(255, 255, 255, 0.94)",
            border: "1px solid #DCEBF0",
            borderRadius: 99,
            padding: "8px 18px",
            boxShadow: "0 4px 14px rgba(16, 42, 58, 0.06)",
          }}
        >
          <BrainCircuit size={20} color="#0194B4" strokeWidth={2.2} />
          <span style={{ fontWeight: 900, fontSize: 14, letterSpacing: "0.04em", color: "#102A3A" }}>
            QUIZ <span style={{ color: "#0194B4" }}>MASTER</span>
          </span>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {sortedList.length > 0 && effectiveRevealStep >= 3 && (
            <button
              type="button"
              data-testid="podium-replay-btn"
              onClick={handleReplayReveal}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "rgba(255, 255, 255, 0.96)",
                border: "1px solid #CFE6EE",
                borderRadius: 99,
                padding: "7px 14px",
                boxShadow: "0 4px 12px rgba(16, 42, 58, 0.05)",
                color: "#01738D",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
              title="Replay 3-2-1 Podium Reveal"
            >
              <RotateCcw size={13} strokeWidth={2.4} />
              <span>Replay 3-2-1</span>
            </button>
          )}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              background: "rgba(255, 255, 255, 0.96)",
              border: "1px solid #D1FAE5",
              borderRadius: 99,
              padding: "7px 14px",
              boxShadow: "0 4px 12px rgba(16, 42, 58, 0.05)",
              color: "#15803D",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <CheckCircle2 size={15} color="#16A34A" strokeWidth={2.4} />
            <span>Session Completed</span>
          </div>

          {onGoHome && (
            <button
              onClick={onGoHome}
              title="Back to Home"
              aria-label="Back to Home"
              className="qm-btn-teal"
              style={{
                width: 40,
                minHeight: 40,
                padding: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Home size={18} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Container */}
      <div
        className="qm-final-main"
        style={{
          position: "relative",
          zIndex: 4,
          maxWidth: 1040,
          margin: "0 auto",
          padding: "16px 20px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* Title Section */}
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <h1
            style={{
              fontSize: "clamp(30px, 4.8vw, 48px)",
              fontWeight: 900,
              letterSpacing: "-0.025em",
              margin: "0 0 8px",
              color: activeBgTheme.headingColor,
              lineHeight: 1.1,
              textShadow: activeBgTheme.isDark ? "0 3px 16px rgba(0, 0, 0, 0.45)" : "none",
            }}
          >
            <span style={{ color: activeBgTheme.headingColor }}>Final </span>
            <span style={{ color: activeBgTheme.accentColor }}>Standings</span>
          </h1>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
            }}
          >
            <div className="qm-final-divider-line" style={{ width: 64, height: 1.5, background: activeBgTheme.subtextColor, opacity: 0.45 }} />
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: activeBgTheme.subtextColor,
                letterSpacing: "0.01em",
              }}
            >
              Quiz Completed Successfully
            </span>
            <div className="qm-final-divider-line" style={{ width: 64, height: 1.5, background: activeBgTheme.subtextColor, opacity: 0.45 }} />
          </div>
        </div>

        {/* Optional Player Highlight Card (used by ResultPage) */}
        {headerSlot}

        {/* Active 3 -> 2 -> 1 Podium Step Callout */}

          {activeStepCallout && (
            <motion.div
              key={activeStepCallout}
              data-testid="podium-step-callout"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72, y: 6 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: [0.72, 1.08, 1], y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: -6 }}
              transition={{ duration: shouldReduceMotion ? 0.08 : 0.35, ease: MOTION_EASE }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "5px 14px",
                marginTop: 4,
                borderRadius: 99,
                background: "rgba(16, 42, 58, 0.88)",
                border: "1.5px solid #F4BE38",
                color: "#FDE047",
                fontSize: 11,
                fontFamily: "'DM Mono', monospace",
                fontWeight: 900,
                letterSpacing: "0.1em",
                boxShadow: "0 8px 20px rgba(16, 42, 58, 0.2)",
              }}
            >
              <Sparkles size={13} color="#FDE047" />
              <span>{activeStepCallout}</span>
            </motion.div>
          )}


        {/* 1. Top 3 Winners 3D Podium */}
        {sortedList.length > 0 && (
          <div
            className="qm-podium-stage"
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: sortedList.length === 1 ? 0 : 14,
              width: "100%",
              maxWidth: 680,
              marginTop: 18,
              paddingTop: 12,
            }}
          >
            {sortedList.length >= 2 && renderPodiumColumn(second, 2)}
            {first && renderPodiumColumn(first, 1)}
            {sortedList.length >= 3 && renderPodiumColumn(third, 3)}
          </div>
        )}

        {/* Sculpted 3D Stage Plinth Base under Podium */}
        {sortedList.length > 0 && (
          <div
            data-testid="podium-stage-plinth"
            style={{
              width: "100%",
              maxWidth: sortedList.length === 1 ? 300 : sortedList.length === 2 ? 460 : 680,
              marginBottom: 26,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <div
              style={{
                width: "100%",
                height: 5,
                background:
                  "linear-gradient(90deg, #01738D 0%, #0194B4 25%, #F4BE38 50%, #0194B4 75%, #01738D 100%)",
                borderRadius: 99,
                boxShadow: "0 4px 14px rgba(1, 148, 180, 0.35)",
              }}
            />
            <div
              style={{
                width: "98%",
                height: 16,
                background:
                  "linear-gradient(180deg, rgba(1, 148, 180, 0.24) 0%, rgba(1, 115, 141, 0.06) 100%)",
                clipPath: "polygon(3% 0%, 97% 0%, 100% 100%, 0% 100%)",
                borderBottom: "1px solid rgba(1, 148, 180, 0.20)",
              }}
            />
          </div>
        )}

        {/* 2. Leaderboard List — Strictly Starts From Rank 4 (Excludes Ranks 1, 2, 3) */}
        {effectiveRevealStep >= 3 && remainingList.length > 0 && (
          <motion.div
            className="qm-standings-card"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.34, ease: MOTION_EASE }}
            style={{
              width: "100%",
              background: "transparent",
              padding: 0,
              marginBottom: 24,
              boxSizing: "border-box",
            }}
          >
            {/* Desktop Grid Card Rows */}
            <div className="qm-standings-table-wrap" style={{ overflowX: "auto" }}>
              <div role="table" aria-label="Leaderboard Standings" style={{ minWidth: 780 }}>
                {/* Column Header Strip */}
                <div
                  role="row"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "82px minmax(180px, 1.8fr) minmax(135px, 1.15fr) minmax(135px, 1.1fr) minmax(115px, 0.95fr) 124px",
                    gap: 12,
                    alignItems: "center",
                    padding: "11px 18px",
                    marginBottom: 10,
                    borderRadius: 14,
                    background: "linear-gradient(90deg, rgba(1, 148, 180, 0.92) 0%, rgba(1, 115, 141, 0.92) 100%)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255, 255, 255, 0.32)",
                    color: "#FFFFFF",
                    fontSize: 11.5,
                    fontWeight: 800,
                    fontFamily: "'DM Mono', monospace",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    boxShadow: "0 8px 20px -6px rgba(1, 148, 180, 0.36)",
                  }}
                >
                  <div role="columnheader">Rank</div>
                  <div role="columnheader">Player Name</div>
                  <div role="columnheader">Score</div>
                  <div role="columnheader">Correct Answers</div>
                  <div role="columnheader">Time Taken</div>
                  <div role="columnheader" style={{ textAlign: "center" }}>
                    Status
                  </div>
                </div>

                {/* Translucent Elevated Row Cards Matching Stage Background */}
                <div role="rowgroup" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {remainingList.map((p, index) => {
                    const rankNumber = index + 4;
                    const avatarSrc = getAvatarSrc ? getAvatarSrc(p) : null;
                    const scoreVal = Number(p?.score ?? 0);
                    const scorePct = Math.max(6, Math.min(100, Math.round((scoreVal / topScore) * 100)));
                    const hasActivity =
                      Number(p?.answered_count || 0) > 0 ||
                      scoreVal > 0 ||
                      Number(p?.total_response_time || 0) > 0;
                    const statusBadge = getParticipantStatus(p);
                    const isYou =
                      currentUsername &&
                      p?.username?.toLowerCase().trim() === currentUsername;

                    return (
                      <motion.div
                        key={p?.id || `${p?.username}-${rankNumber}`}
                        ref={isYou && yourRowRef ? yourRowRef : undefined}
                        role="row"
                        className="qm-standings-row"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: shouldReduceMotion ? 0.06 : 0.24,
                          delay: shouldReduceMotion ? 0 : Math.min(index, 8) * 0.04,
                          ease: MOTION_EASE,
                        }}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "82px minmax(180px, 1.8fr) minmax(135px, 1.15fr) minmax(135px, 1.1fr) minmax(115px, 0.95fr) 124px",
                          gap: 12,
                          alignItems: "center",
                          padding: "12px 18px",
                          borderRadius: 14,
                          background: isYou
                            ? "linear-gradient(90deg, rgba(226, 246, 251, 0.90) 0%, rgba(255, 255, 255, 0.88) 100%)"
                            : activeBgTheme.isDark
                            ? "rgba(255, 255, 255, 0.90)"
                            : "rgba(255, 255, 255, 0.54)",
                          backdropFilter: "blur(12px)",
                          border: isYou
                            ? "1.5px solid #0194B4"
                            : "1.5px solid rgba(1, 148, 180, 0.24)",
                          boxShadow: isYou
                            ? "0 8px 22px -6px rgba(1, 148, 180, 0.24)"
                            : "0 4px 16px -4px rgba(1, 148, 180, 0.12)",
                        }}
                      >
                        {/* Rank Badge */}
                        <div role="cell">
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              minWidth: 42,
                              height: 30,
                              padding: "0 10px",
                              borderRadius: 10,
                              background: isYou ? "#F4BE38" : "#E6F7FA",
                              border: isYou ? "1px solid #D99D12" : "1px solid #98E8DE",
                              color: isYou ? "#102A3A" : "#01738D",
                              fontFamily: "'DM Mono', monospace",
                              fontWeight: 900,
                              fontSize: 13,
                            }}
                          >
                            #{rankNumber}
                          </span>
                        </div>

                        {/* Player Name & Avatar */}
                        <div role="cell" style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: "50%",
                              border: `2px solid ${isYou ? "#F4BE38" : "#0194B4"}`,
                              overflow: "hidden",
                              background: "#F8FAFC",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              boxShadow: "0 2px 8px rgba(1, 148, 180, 0.14)",
                            }}
                          >
                            {avatarSrc ? (
                              <img
                                src={avatarSrc}
                                alt={p?.username || ""}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <User size={16} color="#0194B4" />
                            )}
                          </div>
                          <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>
                            <span
                              style={{
                                fontWeight: 800,
                                fontSize: 14.5,
                                color: "#102A3A",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {p?.username || "—"}
                            </span>
                            {isYou && (
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  fontFamily: "'DM Mono', monospace",
                                  color: "#FFFFFF",
                                  background: "#0194B4",
                                  borderRadius: 99,
                                  padding: "2px 9px",
                                  flexShrink: 0,
                                }}
                              >
                                YOU
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Score + Mini Bar */}
                        <div role="cell">
                          <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                            <span
                              style={{
                                fontFamily: "'DM Mono', monospace",
                                fontWeight: 900,
                                fontSize: 15,
                                color: "#0194B4",
                              }}
                            >
                              {scoreVal.toLocaleString()}
                            </span>
                            <span
                              style={{
                                fontFamily: "'DM Mono', monospace",
                                fontWeight: 700,
                                fontSize: 11,
                                color: "#64748B",
                              }}
                            >
                              pts
                            </span>
                          </div>
                          <div
                            style={{
                              width: "85%",
                              maxWidth: 110,
                              height: 5,
                              borderRadius: 99,
                              background: "#E6F4F8",
                              marginTop: 5,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${scorePct}%`,
                                height: "100%",
                                borderRadius: 99,
                                background: "linear-gradient(90deg, #0194B4 0%, #F4BE38 100%)",
                              }}
                            />
                          </div>
                        </div>

                        {/* Correct Answers Chip */}
                        <div role="cell">
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "5px 11px",
                              borderRadius: 10,
                              background: "rgba(255, 255, 255, 0.68)",
                              border: "1px solid #BFE5EE",
                              fontFamily: "'DM Mono', monospace",
                              fontWeight: 700,
                              fontSize: 13,
                              color: "#102A3A",
                            }}
                          >
                            <Target size={13} color="#0194B4" strokeWidth={2.3} />
                            <span>{formatCorrectAnswers(p)}</span>
                          </span>
                        </div>

                        {/* Time Taken Chip */}
                        <div role="cell">
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "5px 11px",
                              borderRadius: 10,
                              background: "rgba(255, 255, 255, 0.68)",
                              border: "1px solid #BFE5EE",
                              fontFamily: "'DM Mono', monospace",
                              fontWeight: 700,
                              fontSize: 13,
                              color: "#334155",
                            }}
                          >
                            <Clock size={13} color="#01738D" strokeWidth={2.3} />
                            <span>{formatTimeTaken(p?.total_response_time, hasActivity)}</span>
                          </span>
                        </div>

                        {/* Status Pill */}
                        <div role="cell" style={{ textAlign: "center" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "5px 12px",
                              borderRadius: 99,
                              fontSize: 12,
                              fontWeight: 800,
                              background: statusBadge.bg,
                              color: statusBadge.color,
                              border: `1px solid ${statusBadge.border}`,
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                background: statusBadge.color,
                              }}
                            />
                            {statusBadge.label}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mobile Card List */}
            <div className="qm-standings-mobile-list">
              {remainingList.map((p, index) => {
                const rankNumber = index + 4;
                const avatarSrc = getAvatarSrc ? getAvatarSrc(p) : null;
                const scoreVal = Number(p?.score ?? 0);
                const hasActivity =
                  Number(p?.answered_count || 0) > 0 ||
                  scoreVal > 0 ||
                  Number(p?.total_response_time || 0) > 0;
                const statusBadge = getParticipantStatus(p);
                const isYou =
                  currentUsername &&
                  p?.username?.toLowerCase().trim() === currentUsername;
                return (
                  <div
                    key={`m-${p?.id || `${p?.username}-${rankNumber}`}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "11px 12px",
                      borderRadius: 14,
                      background: isYou
                        ? "linear-gradient(90deg, rgba(226, 246, 251, 0.90) 0%, rgba(255, 255, 255, 0.88) 100%)"
                        : activeBgTheme.isDark
                        ? "rgba(255, 255, 255, 0.90)"
                        : "rgba(255, 255, 255, 0.54)",
                      backdropFilter: "blur(12px)",
                      border: isYou ? "1.5px solid #0194B4" : "1.5px solid rgba(1, 148, 180, 0.24)",
                      boxShadow: "0 4px 14px -4px rgba(1, 148, 180, 0.12)",
                    }}
                  >
                    <span
                      style={{
                        minWidth: 36,
                        height: 28,
                        padding: "0 7px",
                        borderRadius: 8,
                        background: isYou ? "#F4BE38" : "#E6F7FA",
                        border: isYou ? "1px solid #D99D12" : "1px solid #98E8DE",
                        color: isYou ? "#102A3A" : "#01738D",
                        fontFamily: "'DM Mono', monospace",
                        fontWeight: 900,
                        fontSize: 12,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      #{rankNumber}
                    </span>
                    <div style={{ width: 36, height: 36, borderRadius: "50%", border: `2px solid ${isYou ? "#F4BE38" : "#0194B4"}`, overflow: "hidden", background: "#F8FAFC", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {avatarSrc ? (
                        <img src={avatarSrc} alt={p?.username || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <User size={15} color="#0194B4" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontWeight: 800, fontSize: 13.5, color: "#102A3A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {p?.username || "—"}
                        </span>
                        {isYou && (
                          <span style={{ fontSize: 10, fontWeight: 800, color: "#FFFFFF", background: "#0194B4", borderRadius: 99, padding: "1px 7px", flexShrink: 0 }}>
                            YOU
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748B", fontFamily: "'DM Mono', monospace", marginTop: 2 }}>
                        {formatCorrectAnswers(p)} · {formatTimeTaken(p?.total_response_time, hasActivity)}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontWeight: 900, fontSize: 13, color: "#0194B4" }}>
                        {scoreVal.toLocaleString()} <span style={{ color: "#64748B", fontSize: 10.5, fontWeight: 700 }}>pts</span>
                      </div>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 3, padding: "2px 8px", borderRadius: 99, fontSize: 10, fontWeight: 800, background: statusBadge.bg, color: statusBadge.color, border: `1px solid ${statusBadge.border}` }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: statusBadge.color }} />
                        {statusBadge.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Middle slot (optional extensions) */}
        {middleSlot}

        {/* Question Review or Extra Footer Sections (e.g. ResultPage) */}
        {footerSlot}

        {/* Join Another Session CTA */}
        {effectiveRevealStep >= 3 && (
          <div style={{ textAlign: "center", marginTop: 10 }}>
            <button
              onClick={onJoinAnother}
              className="qm-btn-teal"
              style={{
                minHeight: 44,
                padding: "0 28px",
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 600,
                fontSize: 15,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
                boxShadow: "0 0 0 2px #F4BE38, 0 8px 20px rgba(1, 148, 180, 0.25)",
              }}
            >
              <RotateCcw size={17} strokeWidth={2.3} />
              <span>Join Another Session</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

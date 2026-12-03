import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { User } from "lucide-react";

export const AVATAR_MOOD_STORAGE_KEY = "quiz_player_avatar_mood";
export const AVATAR_MOOD_EVENT_NAME = "quiz:player-avatar-mood-updated";

export const AVATAR_MOODS = [
  { id: "auto", label: "Auto Live" },
  { id: "smile", label: "Big Smile" },
  { id: "wink", label: "Cool Wink" },
  { id: "wave", label: "Wave" },
  { id: "cheer", label: "Cheer" },
];

const CYCLE_ACTIONS = ["smile", "wink", "wave", "cheer"];

const ACTION_THEME = {
  smile: {
    bg: "#FFF9DB",
    border: "#F4BE38",
    glow: "rgba(244, 190, 56, 0.35)",
  },
  wink: {
    bg: "#E6F7FA",
    border: "#0194B4",
    glow: "rgba(1, 148, 180, 0.32)",
  },
  wave: {
    bg: "#FEF3C7",
    border: "#F59E0B",
    glow: "rgba(245, 158, 11, 0.32)",
  },
  cheer: {
    bg: "#ECFDF5",
    border: "#10B981",
    glow: "rgba(16, 185, 129, 0.32)",
  },
};

const LIVE_AVATAR_CSS = `
  @keyframes qmAvatarLiveBob {
    0%, 100% { transform: translateY(0px) rotate(0deg) scale(1); }
    30% { transform: translateY(-2px) rotate(-2.4deg) scale(1.03); }
    62% { transform: translateY(-1px) rotate(2.4deg) scale(1.045); }
  }
  @keyframes qmAvatarHappyPop {
    0% { transform: scale(1); }
    35% { transform: scale(1.12, 0.92); }
    70% { transform: scale(0.96, 1.07); }
    100% { transform: scale(1); }
  }
  @keyframes qmAvatarSheenSweep {
    0%, 58% { transform: translateX(-140%) rotate(22deg); opacity: 0; }
    72% { opacity: 0.45; }
    100% { transform: translateX(160%) rotate(22deg); opacity: 0; }
  }
  @keyframes qmSvgBlink {
    0%, 40%, 48%, 100% { transform: scaleY(1); }
    44% { transform: scaleY(0.12); }
  }
  @keyframes qmSvgWink {
    0%, 26%, 54%, 100% { transform: scaleY(1); }
    32%, 48% { transform: scaleY(0.14); }
  }
  @keyframes qmSvgCheekPulse {
    0%, 100% { opacity: 0.55; }
    50% { opacity: 0.95; }
  }
  @keyframes qmSvgSmileBounce {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.09); }
  }
  @keyframes qmSvgHandWave {
    0%, 100% { transform: rotate(-12deg); }
    50% { transform: rotate(22deg); }
  }
  @keyframes qmSvgSparkle {
    0%, 100% { transform: scale(0.85) rotate(0deg); opacity: 0.78; }
    50% { transform: scale(1.18) rotate(18deg); opacity: 1; }
  }
  @keyframes qmActionPopUp {
    0% { transform: translate(-50%, 2px) scale(0.55); opacity: 0; }
    24% { transform: translate(-50%, -10px) scale(1.12); opacity: 1; }
    100% { transform: translate(-50%, -26px) scale(0.92); opacity: 0; }
  }
`;

function ensureLiveAvatarStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById("qm-live-avatar-css")) return;
  const styleEl = document.createElement("style");
  styleEl.id = "qm-live-avatar-css";
  styleEl.textContent = LIVE_AVATAR_CSS;
  document.head.appendChild(styleEl);
}

function hashSeed(seed) {
  const str = String(seed ?? "0");
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function readStoredPlayerAvatarMood() {
  try {
    const raw = localStorage.getItem(AVATAR_MOOD_STORAGE_KEY);
    return AVATAR_MOODS.some((m) => m.id === raw) ? raw : "auto";
  } catch {
    return "auto";
  }
}

export function persistPlayerAvatarMood(moodId) {
  const safeMood = AVATAR_MOODS.some((m) => m.id === moodId) ? moodId : "auto";
  try {
    localStorage.setItem(AVATAR_MOOD_STORAGE_KEY, safeMood);
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent(AVATAR_MOOD_EVENT_NAME, { detail: safeMood }));
  } catch {}
  return safeMood;
}

export function usePlayerAvatarMood() {
  const [mood, setMood] = useState(() => readStoredPlayerAvatarMood());

  useEffect(() => {
    const onMoodChange = (ev) => {
      if (ev?.detail) setMood(ev.detail);
    };
    const onStorage = (ev) => {
      if (ev.key === AVATAR_MOOD_STORAGE_KEY && ev.newValue) {
        setMood(readStoredPlayerAvatarMood());
      }
    };
    window.addEventListener(AVATAR_MOOD_EVENT_NAME, onMoodChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AVATAR_MOOD_EVENT_NAME, onMoodChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const updateMood = useCallback((nextMood) => {
    const saved = persistPlayerAvatarMood(nextMood);
    setMood(saved);
    return saved;
  }, []);

  return { mood, updateMood };
}

function LiveMoodSvg({ action = "smile", size = 16, animate = true }) {
  if (action === "wink") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.5" />
        <g style={{ transformOrigin: "8.5px 9.5px", animation: animate ? "qmSvgWink 2.2s ease-in-out infinite" : "none" }}>
          <circle cx="8.5" cy="9.5" r="1.45" fill="#172B3A" />
        </g>
        <circle cx="15.5" cy="9.5" r="1.45" fill="#172B3A" />
        <circle cx="7" cy="13.2" r="1.4" fill="#FB7185" opacity="0.7" />
        <circle cx="17" cy="13.2" r="1.4" fill="#FB7185" opacity="0.7" />
        <path
          d="M8.5 14.5 Q12.2 18.2 15.8 14"
          stroke="#172B3A"
          strokeWidth="1.8"
          strokeLinecap="round"
          style={{ transformOrigin: "12px 15px", animation: animate ? "qmSvgSmileBounce 1.8s ease-in-out infinite" : "none" }}
        />
        <path
          d="M19.5 3.5 L20.2 5.2 L22 5.8 L20.2 6.5 L19.5 8.2 L18.8 6.5 L17 5.8 L18.8 5.2 Z"
          fill="#0194B4"
          style={{ transformOrigin: "19.5px 5.8px", animation: animate ? "qmSvgSparkle 1.8s ease-in-out infinite" : "none" }}
        />
      </svg>
    );
  }

  if (action === "wave") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        style={{ transformOrigin: "12px 18px", animation: animate ? "qmSvgHandWave 1s ease-in-out infinite" : "none" }}
      >
        <path
          d="M6.5 12.5V6.5a1.3 1.3 0 0 1 2.6 0V11V4.8a1.3 1.3 0 0 1 2.6 0V11V5.8a1.3 1.3 0 0 1 2.6 0V11V8.3a1.3 1.3 0 0 1 2.6 0v6.2a5.8 5.8 0 0 1-5.8 5.8h-1.1a5.4 5.4 0 0 1-5.1-3.6l-1.3-3.4a1.3 1.3 0 0 1 2.4-1l.5 1.1"
          fill="#FBBF24"
          stroke="#92400E"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (action === "cheer") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9.5" fill="#FDE047" stroke="#059669" strokeWidth="1.5" />
        <path
          d="M7.2 10 L8.4 8.5 L9.6 10"
          stroke="#172B3A"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14.4 10 L15.6 8.5 L16.8 10"
          stroke="#172B3A"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.2 13.8 Q12 18.8 15.8 13.8 Z"
          fill="#FB7185"
          stroke="#172B3A"
          strokeWidth="1.4"
          strokeLinejoin="round"
          style={{ transformOrigin: "12px 15px", animation: animate ? "qmSvgSmileBounce 1.4s ease-in-out infinite" : "none" }}
        />
        <circle
          cx="19.5"
          cy="4.5"
          r="2"
          fill="#10B981"
          style={{ transformOrigin: "19.5px 4.5px", animation: animate ? "qmSvgSparkle 1.3s ease-in-out infinite" : "none" }}
        />
      </svg>
    );
  }

  // Default: animated happy "smile"
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.5" />
      <g style={{ transformOrigin: "8.6px 9.5px", animation: animate ? "qmSvgBlink 3s ease-in-out infinite" : "none" }}>
        <circle cx="8.6" cy="9.5" r="1.4" fill="#172B3A" />
      </g>
      <g style={{ transformOrigin: "15.4px 9.5px", animation: animate ? "qmSvgBlink 3s ease-in-out infinite" : "none" }}>
        <circle cx="15.4" cy="9.5" r="1.4" fill="#172B3A" />
      </g>
      <circle
        cx="6.8"
        cy="13"
        r="1.5"
        fill="#FB7185"
        style={{ animation: animate ? "qmSvgCheekPulse 2.2s ease-in-out infinite" : "none" }}
      />
      <circle
        cx="17.2"
        cy="13"
        r="1.5"
        fill="#FB7185"
        style={{ animation: animate ? "qmSvgCheekPulse 2.2s ease-in-out infinite" : "none" }}
      />
      <path
        d="M8.2 13.8 Q12 18.2 15.8 13.8"
        stroke="#172B3A"
        strokeWidth="1.8"
        strokeLinecap="round"
        style={{ transformOrigin: "12px 15px", animation: animate ? "qmSvgSmileBounce 1.9s ease-in-out infinite" : "none" }}
      />
    </svg>
  );
}

/**
 * Animated circular avatar wrapper that brings static portrait avatars alive with
 * subtle breathing/sway motion, live SVG smile/wink/wave/cheer expressions, and tap/hover reaction pops.
 */
export default function LiveAvatar({
  src,
  alt = "Player",
  size = 48,
  mood = "auto",
  seed = 0,
  showBadge = true,
  badgePosition = "top-right",
  variant = "expressive",
  interactive = true,
  fallbackColor = "#0194B4",
  className = "",
  style = {},
}) {
  const shouldReduceMotion = useReducedMotion();
  const numericSeed = useMemo(() => hashSeed(seed || alt), [seed, alt]);
  const [cycleIndex, setCycleIndex] = useState(() => numericSeed % CYCLE_ACTIONS.length);
  const [burstTick, setBurstTick] = useState(0);

  useEffect(() => {
    ensureLiveAvatarStyles();
  }, []);

  useEffect(() => {
    if (shouldReduceMotion || mood !== "auto" || variant === "minimal") {
      return undefined;
    }
    const offsetMs = (numericSeed % 5) * 240;
    const intervalMs = 3600 + offsetMs;
    const timer = setInterval(() => {
      setCycleIndex((prev) => (prev + 1) % CYCLE_ACTIONS.length);
    }, intervalMs);
    if (typeof timer.unref === "function") {
      timer.unref();
    }
    return () => clearInterval(timer);
  }, [mood, numericSeed, shouldReduceMotion, variant]);

  const activeAction = useMemo(() => {
    if (mood && mood !== "auto" && ACTION_THEME[mood]) {
      return mood;
    }
    return CYCLE_ACTIONS[cycleIndex % CYCLE_ACTIONS.length];
  }, [mood, cycleIndex]);

  const triggerBurst = useCallback(() => {
    if (!interactive || shouldReduceMotion) return;
    setBurstTick((t) => t + 1);
  }, [interactive, shouldReduceMotion]);

  const animDuration = (3.2 + (numericSeed % 7) * 0.25).toFixed(2);
  const animDelay = (-((numericSeed % 9) * 0.35)).toFixed(2);

  const badgeSize = Math.max(18, Math.min(28, Math.round(size * 0.36)));
  const iconSize = Math.max(13, Math.round(badgeSize * 0.72));
  const theme = ACTION_THEME[activeAction] || ACTION_THEME.smile;
  const shouldShowBadge = showBadge && variant !== "minimal" && size >= 34;

  const badgePosStyle =
    badgePosition === "top-left"
      ? { top: -4, left: -4 }
      : { top: -4, right: -4 };

  return (
    <div
      data-testid="live-avatar"
      data-live-action={activeAction}
      className={className}
      onMouseEnter={triggerBurst}
      onClick={triggerBurst}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {/* Portrait viewport with gentle living character animation */}
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          overflow: "hidden",
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation: shouldReduceMotion
            ? "none"
            : burstTick > 0
            ? `qmAvatarHappyPop 0.55s ease, qmAvatarLiveBob ${animDuration}s ${animDelay}s ease-in-out infinite`
            : `qmAvatarLiveBob ${animDuration}s ${animDelay}s ease-in-out infinite`,
        }}
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : (
          <User size={Math.max(14, Math.round(size * 0.45))} color={fallbackColor} />
        )}

        {!shouldReduceMotion && variant !== "minimal" && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background:
                "linear-gradient(110deg, transparent 35%, rgba(255, 255, 255, 0.42) 50%, transparent 65%)",
              animation: `qmAvatarSheenSweep 5.5s ${animDelay}s ease-in-out infinite`,
            }}
          />
        )}
      </div>

      {/* Live Animated Smile / Wink / Wave / Cheer Expression Badge */}
      {shouldShowBadge && (
        <span
          data-testid="live-avatar-badge"
          aria-hidden="true"
          style={{
            position: "absolute",
            ...badgePosStyle,
            width: badgeSize,
            height: badgeSize,
            borderRadius: "50%",
            background: theme.bg,
            border: `1.5px solid ${theme.border}`,
            boxShadow: `0 2px 8px ${theme.glow}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 6,
          }}
        >
          <LiveMoodSvg
            action={activeAction}
            size={iconSize}
            animate={!shouldReduceMotion}
          />
        </span>
      )}

      {/* Floating pop burst when hovered/clicked */}
      {!shouldReduceMotion && burstTick > 0 && variant !== "minimal" && (
        <span
          key={burstTick}
          aria-hidden="true"
          style={{
            position: "absolute",
            top: -8,
            left: "50%",
            pointerEvents: "none",
            zIndex: 8,
            animation: "qmActionPopUp 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          }}
        >
          <LiveMoodSvg action={activeAction} size={Math.max(18, Math.round(size * 0.34))} animate />
        </span>
      )}
    </div>
  );
}

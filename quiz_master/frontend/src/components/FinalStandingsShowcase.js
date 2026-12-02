import React, { useState, useCallback } from "react";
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
} from "lucide-react";
import { MOTION_EASE } from "./PageTransition";

const PODIUM_THEMES = {
  1: {
    tierLabel: "1ST",
    width: 210,
    height: 152,
    avatarSize: 82,
    border: "#F4BE38",
    trophyGradient: ["#FFF1A8", "#F4BE38", "#C88A0B"],
    trophyStroke: "#A16207",
    pedestalBg: "linear-gradient(180deg, #FFE17D 0%, #F4BE38 45%, #D99A12 100%)",
    pedestalTop: "linear-gradient(90deg, #FFF7CC 0%, #FFE07D 50%, #F4BE38 100%)",
    pedestalBorder: "#D99A12",
    bannerBg: "linear-gradient(180deg, #FFF9DB 0%, #FDE047 100%)",
    bannerText: "#102A3A",
    bannerBorder: "#EAB308",
    shadow: "0 12px 28px rgba(16, 42, 58, 0.14)",
    delay: "0.08s",
  },
  2: {
    tierLabel: "2ND",
    width: 172,
    height: 112,
    avatarSize: 66,
    border: "#CBD5E1",
    trophyGradient: ["#FFFFFF", "#E2E8F0", "#94A3B8"],
    trophyStroke: "#64748B",
    pedestalBg: "linear-gradient(180deg, #F1F5F9 0%, #CBD5E1 48%, #94A3B8 100%)",
    pedestalTop: "linear-gradient(90deg, #FFFFFF 0%, #E2E8F0 55%, #CBD5E1 100%)",
    pedestalBorder: "#94A3B8",
    bannerBg: "linear-gradient(180deg, #FFFFFF 0%, #E2E8F0 100%)",
    bannerText: "#102A3A",
    bannerBorder: "#94A3B8",
    shadow: "0 10px 24px rgba(16, 42, 58, 0.12)",
    delay: "0.22s",
  },
  3: {
    tierLabel: "3RD",
    width: 164,
    height: 92,
    avatarSize: 62,
    border: "#D99152",
    trophyGradient: ["#FDE1C3", "#D98A4E", "#9A5218"],
    trophyStroke: "#7C3F12",
    pedestalBg: "linear-gradient(180deg, #F3B37A 0%, #CE7B3B 50%, #9E551C 100%)",
    pedestalTop: "linear-gradient(90deg, #FDE2C8 0%, #F3B37A 55%, #D98A4E 100%)",
    pedestalBorder: "#A3581E",
    bannerBg: "linear-gradient(180deg, #FFF0DF 0%, #F3B37A 100%)",
    bannerText: "#102A3A",
    bannerBorder: "#C26D2D",
    shadow: "0 10px 22px rgba(16, 42, 58, 0.12)",
    delay: "0.34s",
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
}) {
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
  const sortedList = Array.isArray(participants) ? participants : [];
  const [first, second, third] = sortedList;
  const remainingList = sortedList.slice(3);

  const totalCount = sortedList.length;
  const topScore =
    totalCount > 0
      ? Math.max(...sortedList.map((item) => Number(item?.score) || 0), 1)
      : 1;

  const isPodiumVisible = (place) => {
    if (revealStep >= 3) return true;
    if (place === 3) return revealStep >= 1;
    if (place === 2) return revealStep >= 2;
    return revealStep >= 3;
  };

  const renderPodiumColumn = (player, place) => {
    if (!player) return null;
    const theme = PODIUM_THEMES[place];
    const isChamp = place === 1;
    const visible = isPodiumVisible(place);
    const avatarUrl = getAvatarSrc ? getAvatarSrc(player) : null;
    const isYou =
      currentUsername &&
      player?.username?.toLowerCase().trim() === currentUsername;

    return (
      <div
        key={`podium-${place}-${player.id || player.username}`}
        className={`qm-podium-col qm-podium-${place}`}
        style={{
          width: theme.width,
          maxWidth: "33%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          zIndex: isChamp ? 5 : 3,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(24px)",
          transition: "opacity 0.5s ease, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)",
          animation: visible ? `fadeUp 0.6s ${theme.delay} ease both` : "none",
        }}
      >
        {/* Avatar Headpiece */}
        <div
          style={{
            position: "relative",
            paddingTop: 0,
            marginBottom: -10,
            zIndex: 4,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >

          <div
            className={`qm-podium-avatar qm-podium-avatar-${place}`}
            style={{
              position: "relative",
              width: theme.avatarSize,
              height: theme.avatarSize,
              borderRadius: "50%",
              border: `4px solid ${theme.border}`,
              background: "#FFFFFF",
              overflow: "hidden",
              boxShadow: theme.shadow,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 2,
            }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={player.username || ""}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <User size={Math.round(theme.avatarSize * 0.45)} color="#0194B4" />
            )}
          </div>

          {/* Curved Name Ribbon */}
          <div
            className="qm-podium-ribbon"
            style={{
              marginTop: -12,
              background: theme.bannerBg,
              border: `1.5px solid ${theme.bannerBorder}`,
              borderRadius: 10,
              padding: isChamp ? "4px 20px" : "3px 14px",
              minWidth: isChamp ? 126 : 102,
              maxWidth: "95%",
              textAlign: "center",
              boxShadow: "0 4px 12px rgba(16, 42, 58, 0.14)",
              zIndex: 3,
            }}
          >
            <div
              className="qm-podium-ribbon-name"
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 800,
                fontSize: isChamp ? 16 : 14,
                color: theme.bannerText,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {isYou ? `${player.username} (You)` : player.username || "—"}
            </div>
          </div>

          {/* Score Pill */}
          <div
            className="qm-podium-score"
            style={{
              marginTop: 4,
              background: "#102A3A",
              color: "#FFFFFF",
              borderRadius: 99,
              padding: "3px 16px",
              fontFamily: "'DM Mono', monospace",
              fontWeight: 800,
              fontSize: isChamp ? 15 : 13,
              boxShadow: "0 4px 10px rgba(16, 42, 58, 0.22)",
              zIndex: 3,
            }}
          >
            {Number(player.score ?? 0).toLocaleString()} pts
          </div>
        </div>

        {/* 3D Pedestal Block */}
        <div
          style={{
            width: "100%",
            marginTop: 14,
            borderRadius: "14px 14px 0 0",
            overflow: "hidden",
            border: `1.5px solid ${theme.pedestalBorder}`,
            borderBottom: "none",
            boxShadow: theme.shadow,
            position: "relative",
            zIndex: 3,
          }}
        >
          {/* Top 3D Bevel Lip */}
          <div
            style={{
              height: 12,
              background: theme.pedestalTop,
              borderBottom: "1px solid rgba(255, 255, 255, 0.55)",
            }}
          />
          {/* Front Face */}
          <div
            className={`qm-podium-block-${place}`}
            style={{
              height: theme.height,
              background: theme.pedestalBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <div
              className="qm-podium-num-ring"
              style={{
                width: isChamp ? 66 : 52,
                height: isChamp ? 66 : 52,
                borderRadius: "50%",
                background: "rgba(255, 255, 255, 0.22)",
                border: "2px solid rgba(255, 255, 255, 0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "inset 0 2px 6px rgba(16, 42, 58, 0.12)",
              }}
            >
              <span
                className="qm-podium-num"
                style={{
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: isChamp ? 36 : 28,
                  fontWeight: 900,
                  color: "#FFFFFF",
                  textShadow: "0 2px 6px rgba(16, 42, 58, 0.25)",
                }}
              >
                {place}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      onMouseMove={handleStageMouseMove}
      onClick={handleStageClick}
      style={{
        minHeight: "100vh",
        width: "100%",
        background:
          "radial-gradient(ellipse at 50% 18%, #FFFFFF 0%, #E8F7FC 44%, #CBEBF5 100%)",
        position: "relative",
        overflowX: "hidden",
        paddingBottom: 56,
        fontFamily: "'DM Sans', sans-serif",
        color: "#102A3A",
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
        .qm-standings-mobile-list { display: none; }
        .qm-standings-row {
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
        }
        .qm-standings-row:hover {
          transform: translateY(-2px);
          border-color: #0194B4 !important;
          box-shadow: 0 10px 24px -8px rgba(1, 148, 180, 0.22) !important;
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
          .qm-podium-ribbon { min-width: 0 !important; max-width: 100% !important; padding: 3px 8px !important; }
          .qm-podium-ribbon-name { font-size: 12px !important; }
          .qm-podium-score { font-size: 11px !important; padding: 2px 10px !important; }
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
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          overflow: "hidden",
        }}
      >
        {/* Subtle Arena Grid Pattern */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(rgba(1, 148, 180, 0.14) 1.2px, transparent 1.2px)",
            backgroundSize: "32px 32px",
            opacity: 0.45,
          }}
        />

        {/* Animated Stage Spotlight Beams */}
        <div
          style={{
            position: "absolute",
            top: "-10%",
            left: "50%",
            width: "920px",
            height: "75vh",
            background:
              "conic-gradient(from 165deg at 50% 0%, transparent 0deg, rgba(1, 148, 180, 0.14) 16deg, rgba(244, 190, 56, 0.20) 28deg, rgba(1, 148, 180, 0.14) 40deg, transparent 58deg)",
            filter: "blur(18px)",
            animation: "qmSpotlightSweep 5.5s ease-in-out infinite",
          }}
        />

        {/* Concentric Celebration Arena Rings Behind Podium */}
        {[380, 560, 740].map((dim, idx) => (
          <div
            key={dim}
            style={{
              position: "absolute",
              top: "33%",
              left: "50%",
              width: dim,
              height: dim,
              borderRadius: "50%",
              border:
                idx === 1
                  ? "1.5px dashed rgba(244, 190, 56, 0.36)"
                  : "1.5px dashed rgba(1, 148, 180, 0.22)",
              animation: `qmRingPulse ${4.5 + idx}s ease-in-out infinite`,
            }}
          />
        ))}

        {/* Sweeping Ocean Teal & Gold Side / Bottom Stage Ribbons */}
        <svg
          viewBox="0 0 1440 500"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: "100%",
            height: "52vh",
            transform: `translate3d(${parallax.x * -10}px, ${parallax.y * -6}px, 0)`,
            transition: "transform 0.25s ease-out",
          }}
        >
          <defs>
            <linearGradient id="qmRibbonTeal" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#01738D" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#0194B4" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#01738D" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="qmRibbonGold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F4BE38" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#FDE047" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#F4BE38" stopOpacity="0.92" />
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
            fill="#0194B4"
            fillOpacity="0.18"
          />
          <path
            d="M0,210 C310,335 580,340 780,335 C1040,330 1260,285 1440,180 L1440,210 C1250,315 1030,355 780,360 C550,365 290,355 0,245 Z"
            fill="url(#qmRibbonGold)"
          />
          <path
            d="M0,390 C360,445 720,350 1120,425 C1280,455 1380,415 1440,395 L1440,500 L0,500 Z"
            fill="#0194B4"
            fillOpacity="0.22"
          />
        </svg>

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
              color: "#102A3A",
              lineHeight: 1.1,
            }}
          >
            Final <span style={{ color: "#0194B4" }}>Standings</span>
          </h1>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
            }}
          >
            <div className="qm-final-divider-line" style={{ width: 64, height: 1.5, background: "#94A3B8", opacity: 0.45 }} />
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "#334155",
                letterSpacing: "0.01em",
              }}
            >
              Quiz Completed Successfully
            </span>
            <div className="qm-final-divider-line" style={{ width: 64, height: 1.5, background: "#94A3B8", opacity: 0.45 }} />
          </div>
        </div>

        {/* Optional Player Highlight Card (used by ResultPage) */}
        {headerSlot}

        {/* 1. Top 3 Winners 3D Podium */}
        {sortedList.length > 0 && (
          <div
            className="qm-podium-stage"
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: sortedList.length === 1 ? 0 : 18,
              width: "100%",
              maxWidth: 660,
              marginTop: 26,
              paddingTop: 18,
            }}
          >
            {sortedList.length >= 2 && renderPodiumColumn(second, 2)}
            {first && renderPodiumColumn(first, 1)}
            {sortedList.length >= 3 && renderPodiumColumn(third, 3)}
          </div>
        )}

        {/* Base Divider under Podium */}
        {sortedList.length > 0 && (
          <div
            style={{
              width: "100%",
              maxWidth: 620,
              height: 4,
              background: "#0194B4",
              borderRadius: 99,
              marginBottom: 26,
              boxShadow: "0 4px 12px rgba(1, 148, 180, 0.25)",
            }}
          />
        )}

        {/* 2. Leaderboard List — Strictly Starts From Rank 4 (Excludes Ranks 1, 2, 3) */}
        {revealStep >= 3 && remainingList.length > 0 && (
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
                            ? "linear-gradient(90deg, rgba(226, 246, 251, 0.78) 0%, rgba(255, 255, 255, 0.62) 100%)"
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
                        ? "linear-gradient(90deg, rgba(226, 246, 251, 0.78) 0%, rgba(255, 255, 255, 0.62) 100%)"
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
        {revealStep >= 3 && (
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

import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { QRCode } from "react-qrcode-logo";
import { AVATARS } from "../assets/Avatar";
import { Check, Gamepad2, Smartphone, Zap, BarChart3, Target, Clock } from "lucide-react";
import FinalStandingsShowcase, { getPodiumRevealSchedule } from "../components/FinalStandingsShowcase";
import {
  mergeParticipants,
  removeParticipant,
  updateParticipantAvatar,
  updateParticipantAvatarUrl,
  updateParticipantScore,
  upsertParticipant,
} from "../realtimeParticipants";

import { FlyingEmojiContainer } from "../components/FlyingEmoji";
import LiveAvatar from "../components/LiveAvatar";
import GameStartCountdown from "../components/GameStartCountdown";
import { isDefaultQuestionImage, resolveQuestionImageSrc } from "../utils/questionImage";
import {
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  useBackgroundTheme,
} from "../backgroundThemes";

const APP_BG    = "radial-gradient(circle at 12% 18%, rgba(1, 148, 180, 0.10) 0%, transparent 44%), radial-gradient(circle at 88% 14%, rgba(244, 190, 56, 0.14) 0%, transparent 42%), linear-gradient(160deg, #F8FAFC 0%, #E6F7FA 55%, #FFF8E6 100%)";
const FINAL_BG  = "radial-gradient(circle at 12% 18%, rgba(1, 148, 180, 0.10) 0%, transparent 44%), radial-gradient(circle at 88% 14%, rgba(244, 190, 56, 0.14) 0%, transparent 42%), linear-gradient(160deg, #F8FAFC 0%, #E6F7FA 55%, #FFF8E6 100%)";
const GOLD      = "#F4BE38";
const GOLD_LIGHT= "#FFF3CC";
const GOLD_DARK = "#E5AB24";
const GOLD_GLOW = "rgba(244, 190, 56, 0.30)";
const TEAL      = "#00d4b8";
const PURPLE    = "#a78bfa";
const PINK      = "#fb7185";

const CHOICE_CONFIG = [
  {
    bg: "#ffffff",
    border: "#ef4444",
    hoverBg: "#fef2f2",
    accent: "#ef4444",
    label: "A",
    glyph: "▲",
    badgeBg: "linear-gradient(135deg, #ef4444 0%, #DC2626 100%)",
    badgeBorder: "#b91c1c",
    badgeColor: "#ffffff",
    glow: "rgba(239, 68, 68, 0.25)",
    barBg: "#ef4444",
    lightBg: "#fef2f2",
  },
  {
    bg: "#ffffff",
    border: "#3b82f6",
    hoverBg: "#eff6ff",
    accent: "#2563eb",
    label: "B",
    glyph: "◆",
    badgeBg: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
    badgeBorder: "#1d4ed8",
    badgeColor: "#ffffff",
    glow: "rgba(59, 130, 246, 0.25)",
    barBg: "#3b82f6",
    lightBg: "#eff6ff",
  },
  {
    bg: "#ffffff",
    border: "#eab308",
    hoverBg: "#fefce8",
    accent: "#ca8a04",
    label: "C",
    glyph: "●",
    badgeBg: "linear-gradient(135deg, #facc15 0%, #eab308 100%)",
    badgeBorder: "#a16207",
    badgeColor: "#01738D",
    glow: "rgba(250, 204, 21, 0.3)",
    barBg: "#eab308",
    lightBg: "#fefce8",
  },
  {
    bg: "#ffffff",
    border: "#10b981",
    hoverBg: "#ecfdf5",
    accent: "#059669",
    label: "D",
    glyph: "■",
    badgeBg: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    badgeBorder: "#047857",
    badgeColor: "#ffffff",
    glow: "rgba(16, 185, 129, 0.25)",
    barBg: "#10b981",
    lightBg: "#ecfdf5",
  },
];

const GLOBAL_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=DM+Mono:wght@300;400;500&family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,600;0,9..144,700;0,9..144,900;1,9..144,400&display=swap');
  * { box-sizing: border-box; }
  @keyframes fadeUp      { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
  @keyframes packetPulse {
    0% { left: 0%; opacity: 0; transform: translateY(-50%) scale(0.6); }
    15% { opacity: 1; transform: translateY(-50%) scale(1.1); }
    85% { opacity: 1; transform: translateY(-50%) scale(1.1); }
    100% { left: 100%; opacity: 0; transform: translateY(-50%) scale(0.6); }
  }
  @keyframes waveBar {
    0%, 100% { height: 4px; }
    50% { height: 18px; }
  }
  @keyframes beaconPulse {
    0%, 100% { transform: scale(1); opacity: 0.9; }
    50% { transform: scale(1.4); opacity: 0.3; }
  }
  @keyframes cardSlideIn {
    0% { opacity: 0; transform: translateY(14px) scale(0.96); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes popIn       { 0%{transform:scale(0.78);opacity:0} 70%{transform:scale(1.04)} 100%{transform:scale(1);opacity:1} }
  @keyframes starTwinkle { 0%,100%{opacity:var(--op,0.25)} 50%{opacity:0.05} }
  @keyframes timerPulse  { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(0.9)} }
  @keyframes glowBreath  { 0%,100%{opacity:0.5} 50%{opacity:1} }
  @keyframes floatUp     { 0%,100%{opacity:0;transform:none} }
  @keyframes ripple      { 0%{transform:translate(-50%,-50%) scale(0.15);opacity:0.45} 70%{opacity:0.15} 100%{transform:translate(-50%,-50%) scale(1);opacity:0} }
  @keyframes shimmer     { 0%{background-position:-300% center} 100%{background-position:300% center} }
  @keyframes slideRowIn  { 0%{opacity:0;transform:translateX(-50px)} 100%{opacity:1;transform:translateX(0)} }
  @keyframes rankIn      { 0%{opacity:0;transform:translateY(40px) scale(0.94)} 100%{opacity:1;transform:translateY(0) scale(1)} }
  @keyframes podiumGrow  { 0%{transform:scaleY(0);opacity:0;transform-origin:bottom} 100%{transform:scaleY(1);opacity:1;transform-origin:bottom} }
  @keyframes avatarPop   { 0%{transform:scale(0) rotate(-20deg);opacity:0} 70%{transform:scale(1.12) rotate(2deg)} 100%{transform:scale(1) rotate(0);opacity:1} }
  @keyframes crownDrop   { 0%{opacity:0;transform:translateY(-30px) rotate(-10deg)} 70%{transform:translateY(4px) rotate(2deg)} 100%{opacity:1;transform:translateY(0) rotate(0)} }
  
  @keyframes auroraFloat {
    0%, 100% { transform: translate(0px, 0px) scale(1); }
    50% { transform: translate(var(--ax, 18px), var(--ay, -14px)) scale(1.08); }
  }
  @keyframes bgGlyphFloat {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(0.95); opacity: 0.42; }
    50% { transform: translate(var(--tx, 10px), var(--ty, -14px)) rotate(var(--rot, 16deg)) scale(1.12); opacity: 0.82; }
  }
  @keyframes bgWaveSway {
    0%, 100% { transform: translateX(0px) translateY(0px); }
    50% { transform: translateX(-2.5%) translateY(4px); }
  }
  @keyframes radarSweep {
    0% { transform: translate(-50%, -50%) rotate(0deg); }
    100% { transform: translate(-50%, -50%) rotate(360deg); }
  }
  @keyframes radarSweepLine {
    0% { transform: translateY(-50%) rotate(0deg); }
    100% { transform: translateY(-50%) rotate(360deg); }
  }
  @keyframes radarPulseWave {
    0% { transform: translate(-50%, -50%) scale(0.18); opacity: 0.85; }
    50% { opacity: 0.45; }
    100% { transform: translate(-50%, -50%) scale(1.15); opacity: 0; }
  }
  @keyframes ringSpinClockwise {
    from { transform: translate(-50%, -50%) rotate(0deg); }
    to { transform: translate(-50%, -50%) rotate(360deg); }
  }
  @keyframes ringSpinCounter {
    from { transform: translate(-50%, -50%) rotate(360deg); }
    to { transform: translate(-50%, -50%) rotate(0deg); }
  }
  @keyframes beaconCorePulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 16px rgba(253, 224, 71, 0.8), 0 0 32px rgba(1, 148, 180, 0.22); }
    50% { transform: scale(1.1); box-shadow: 0 0 26px rgba(253, 224, 71, 1), 0 0 52px rgba(253, 224, 71, 0.65); }
  }
  @keyframes playfulAvatarFloat {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-7px) scale(1.02); }
  }
  @keyframes avatarBlipWave {
    0% { transform: scale(0.5); opacity: 0.9; }
    100% { transform: scale(2.2); opacity: 0; }
  }
  @keyframes particleFloat {
    0%, 100% { transform: translate(0, 0) scale(0.92); opacity: 0.35; }
    50% { transform: translate(var(--tx, 8px), var(--ty, -10px)) scale(1.18); opacity: 0.88; }
  }
  @keyframes barSlide    { from{width:0} to{width:var(--target-w)} }
  @keyframes numberIn    { 0%{opacity:0;transform:translateY(8px)} 100%{opacity:1;transform:translateY(0)} }
  @keyframes correctPop  { 0%{box-shadow:0 0 0 0 rgba(0,212,184,0)} 50%{box-shadow:0 0 0 10px rgba(0,212,184,0.2)} 100%{box-shadow:0 0 0 0 rgba(0,212,184,0)} }
  @keyframes scanPulse   { 0%,100%{opacity:0.07} 50%{opacity:0.16} }
  @keyframes orbitDot    { 0%{transform:rotate(0deg) translateX(18px) rotate(0deg)} 100%{transform:rotate(360deg) translateX(18px) rotate(-360deg)} }
  @keyframes voteSelected { 0%{transform:scale(1)} 40%{transform:scale(1.04)} 100%{transform:scale(1)} }
  @keyframes lobbyAvatarIn { 0%{opacity:0;transform:translate(calc(-50% + var(--px)),calc(-50% + var(--py))) scale(0.5)} 100%{opacity:1;transform:translate(calc(-50% + var(--px)),calc(-50% + var(--py))) scale(1)} }
  @keyframes lobbyFloat    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
  @keyframes avatarRingPulse { 0%,100%{border-color:#0194B4;box-shadow:0 4px 14px rgba(234,88,12,0.16)} 50%{border-color:#172B3A;box-shadow:0 4px 20px rgba(234,88,12,0.36)} }
  @keyframes cardFloat     { 0%,100%{transform:none} }
  @keyframes trophyBounce  { 0%,100%{transform:none} }
  @keyframes medalSpin     { 0%,100%{transform:none} }
  @keyframes laurelGlow    { 0%,100%{filter:none} }

  @keyframes radarBlip { 0% { transform: scale(0.6); opacity: 0.9; } 70% { transform: scale(2.2); opacity: 0.15; } 100% { transform: scale(3.0); opacity: 0; } }

  @keyframes orbPulse {
    0%, 100% { transform: translate(-50%, -50%) scale(1); filter: drop-shadow(0 0 12px rgba(250, 204, 21, 0.7)); }
    50% { transform: translate(-50%, -50%) scale(1.08); filter: drop-shadow(0 0 24px rgba(250, 204, 21, 0.95)); }
  }
  @keyframes orbPulseRing {
    0% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.9; }
    50% { transform: translate(-50%, -50%) scale(1.25); opacity: 0.35; }
    100% { transform: translate(-50%, -50%) scale(1.45); opacity: 0; }
  }
  @keyframes floatTrophy {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-12px) rotate(3deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes floatQuestion {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-14px) rotate(-3.5deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes floatController {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-15px) rotate(4deg); }
    100% { transform: translateY(0px) rotate(0deg); }
  }
  @keyframes floatRocket {
    0% { transform: translate(0, 0) rotate(0deg); }
    50% { transform: translate(-5px, -13px) rotate(-3deg); }
    100% { transform: translate(0, 0) rotate(0deg); }
  }
  @keyframes sparkleGlow {
    0% { transform: scale(0.9) rotate(0deg); opacity: 0.7; }
    50% { transform: scale(1.15) rotate(12deg); opacity: 1; }
    100% { transform: scale(0.9) rotate(0deg); opacity: 0.7; }
  }
  @keyframes tickerFloat {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-4px); }
  }

  @keyframes rippleYellow { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.75; } 80% { opacity: 0.15; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0; } }

  @media (prefers-reduced-motion: reduce) {
    .aud-radar-anim {
      animation: none !important;
    }
  }

  @keyframes ringRotate    { to{transform:none} }
  @keyframes ringRevRot    { to{transform:none} }
  .glass { background:#ffffff; backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px); border:1px solid rgba(15, 23, 42, 0.08); border-radius:18px; box-shadow:0 10px 30px -5px rgba(15, 23, 42, 0.06), 0 2px 8px rgba(15, 23, 42, 0.03); }
  .glass-gold { background:rgba(255,255,255,0.06); backdrop-filter:blur(20px); border:1px solid rgba(255,215,0,0.20); border-radius:16px; box-shadow:0 2px 16px rgba(255,215,0,0.06); }
  .font-display { font-family:'Fraunces',Georgia,serif; }
  .font-body    { font-family:'DM Sans',system-ui,sans-serif; }
  .font-mono    { font-family:'DM Mono','Courier New',monospace; }
  html, body {
    margin: 0;
    padding: 0;
    min-height: 100%;
    overflow-x: hidden;
  }
  @media (max-width: 768px) {
    html, body {
      overflow-y: auto !important;
      height: auto !important;
    }
    .aud-page {
      height: auto !important;
      min-height: 100vh !important;
      max-height: none !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
    }
    .aud-layout {
      height: auto !important;
      max-height: none !important;
      flex-direction: column !important;
      padding: 14px 12px 24px !important;
      gap: 16px !important;
      overflow: visible !important;
    }
    /* Radar Arena first on mobile */
    .aud-main {
      order: 1 !important;
      height: auto !important;
      max-height: none !important;
      min-height: 0 !important;
      overflow: visible !important;
      width: 100% !important;
      padding: 4px 0 !important;
    }
    .aud-radar-stage {
      min-height: 310px !important;
      max-height: 360px !important;
      transform: scale(0.64) !important;
      transform-origin: center center !important;
      margin: -34px auto !important;
      overflow: visible !important;
    }
    /* Scanner, Game PIN, and other components below the radar */
    .aud-sidebar {
      order: 2 !important;
      height: auto !important;
      max-height: none !important;
      width: 100% !important;
      max-width: 100% !important;
      flex-direction: column !important;
      align-items: center !important;
      padding: 16px !important;
      gap: 12px !important;
      border-radius: 20px !important;
      box-shadow: 0 8px 24px rgba(99, 102, 241, 0.08) !important;
      margin-top: 4px !important;
    }
    .aud-sidebar-qr {
      width: 100% !important;
      display: flex !important;
      justify-content: center !important;
    }
    .aud-float-decor {
      display: none !important;
    }
    .aud-sidebar-players {
      width: 100% !important;
      padding: 10px 16px !important;
      margin: 0 auto !important;
      justify-content: center !important;
    }
    .aud-ticker {
      white-space: normal !important;
      text-align: center !important;
      font-size: 11px !important;
      padding: 6px 4px !important;
      line-height: 1.4 !important;
    }
    .aud-ticker-pill {
      padding: 8px 14px !important;
      border-radius: 16px !important;
    }
    .aud-q-topbar {
      flex-wrap: wrap !important;
      gap: 10px !important;
    }
    .aud-hero-card {
      padding: 20px 16px !important;
      border-radius: 18px !important;
    }
    .aud-choice-grid {
      grid-template-columns: 1fr !important;
      gap: 10px !important;
    }
    .aud-choice-card {
      padding: 14px 16px !important;
      min-height: 76px !important;
      gap: 12px !important;
      border-radius: 16px !important;
    }
    .aud-choice-badge {
      width: 42px !important;
      height: 42px !important;
      border-radius: 12px !important;
      font-size: 19px !important;
    }
    .aud-reveal-banner {
      flex-wrap: wrap !important;
      gap: 10px !important;
      padding: 14px 16px !important;
    }
    .aud-lb-card {
      padding: 14px 12px !important;
      max-height: none !important;
      border-radius: 18px !important;
    }
    .aud-lb-row {
      padding: 10px 10px !important;
      gap: 10px !important;
    }
  }
  @media (max-width: 480px) {
    .aud-radar-stage {
      transform: scale(0.56) !important;
      margin: -50px auto !important;
    }
  }
`;

function StarField() {
  return null;
}

function FloatingOrbs() {
  const auras = [
    { top: "-8%", left: "22%", size: 420, color: "rgba(1, 148, 180, 0.13)", ax: "26px", ay: "18px", dur: "14s", delay: "0s" },
    { top: "48%", left: "62%", size: 460, color: "rgba(244, 190, 56, 0.15)", ax: "-24px", ay: "-20px", dur: "16s", delay: "-4s" },
    { top: "62%", left: "18%", size: 360, color: "rgba(6, 182, 212, 0.11)", ax: "18px", ay: "-16px", dur: "18s", delay: "-8s" },
  ];
  const outerGlyphs = [
    { glyph: "▲", top: "10%", left: "24%", size: 15, color: "rgba(1, 148, 180, 0.28)", tx: "10px", ty: "-14px", rot: "16deg", dur: "7.4s", delay: "0s" },
    { glyph: "◆", top: "14%", right: "6%", size: 16, color: "rgba(244, 190, 56, 0.48)", tx: "-12px", ty: "12px", rot: "-20deg", dur: "8.2s", delay: "-2s" },
    { glyph: "●", bottom: "16%", left: "25%", size: 13, color: "rgba(16, 185, 129, 0.28)", tx: "10px", ty: "12px", rot: "12deg", dur: "6.8s", delay: "-1.2s" },
    { glyph: "■", bottom: "12%", right: "7%", size: 14, color: "rgba(1, 115, 141, 0.26)", tx: "-10px", ty: "-12px", rot: "-14deg", dur: "7.8s", delay: "-3.4s" },
    { glyph: "✦", top: "46%", left: "23%", size: 15, color: "rgba(244, 190, 56, 0.44)", tx: "8px", ty: "-10px", rot: "22deg", dur: "6.5s", delay: "-2.4s" },
    { glyph: "✦", top: "38%", right: "5%", size: 14, color: "rgba(1, 148, 180, 0.34)", tx: "-8px", ty: "10px", rot: "-22deg", dur: "7.5s", delay: "-4.1s" },
  ];
  const dots = [
    { top: "12%", left: "15%", size: 7, tx: "12px", ty: "-15px", dur: "7s", delay: "0s", color: "#0194B4" },
    { top: "22%", left: "78%", size: 9, tx: "-14px", ty: "10px", dur: "8.5s", delay: "1.2s", color: "#facc15" },
    { top: "68%", left: "16%", size: 8, tx: "10px", ty: "12px", dur: "6.8s", delay: "0.5s", color: "#06b6d4" },
    { top: "76%", left: "84%", size: 7, tx: "-10px", ty: "-14px", dur: "9s", delay: "2s", color: "#01738D" },
    { top: "42%", left: "10%", size: 6, tx: "8px", ty: "-8px", dur: "7.5s", delay: "1.8s", color: "#f59e0b" },
    { top: "48%", left: "90%", size: 8, tx: "-8px", ty: "12px", dur: "8s", delay: "0.8s", color: "#3b82f6" },
    { top: "86%", left: "42%", size: 7, tx: "14px", ty: "-10px", dur: "7.2s", delay: "1.5s", color: "#10b981" },
    { top: "14%", left: "52%", size: 6, tx: "-12px", ty: "8px", dur: "6.5s", delay: "2.5s", color: "#ec4899" },
    { top: "32%", left: "30%", size: 6, tx: "10px", ty: "-10px", dur: "8s", delay: "3s", color: "#F4BE38" },
    { top: "60%", left: "70%", size: 7, tx: "-12px", ty: "8px", dur: "7.8s", delay: "1s", color: "#8b5cf6" },
    { top: "80%", left: "28%", size: 8, tx: "6px", ty: "-12px", dur: "6.2s", delay: "2.2s", color: "#14b8a6" },
    { top: "20%", left: "68%", size: 6, tx: "-8px", ty: "10px", dur: "9.2s", delay: "0.4s", color: "#eab308" },
  ];
  return (
    <div data-testid="radar-ambient-bg" style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 1, overflow: "hidden" }}>
      {auras.map((a, idx) => (
        <div
          key={`aura-${idx}`}
          className="aud-radar-anim"
          style={{
            position: "absolute",
            top: a.top,
            left: a.left,
            width: a.size,
            height: a.size,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${a.color} 0%, transparent 70%)`,
            animation: `auroraFloat ${a.dur} ${a.delay} ease-in-out infinite`,
            "--ax": a.ax,
            "--ay": a.ay,
          }}
        />
      ))}
      {outerGlyphs.map((g, idx) => (
        <span
          key={`glyph-${idx}`}
          className="aud-radar-anim"
          style={{
            position: "absolute",
            top: g.top,
            bottom: g.bottom,
            left: g.left,
            right: g.right,
            fontSize: g.size,
            color: g.color,
            fontWeight: 900,
            userSelect: "none",
            animation: `bgGlyphFloat ${g.dur} ${g.delay} ease-in-out infinite`,
            "--tx": g.tx,
            "--ty": g.ty,
            "--rot": g.rot,
          }}
        >
          {g.glyph}
        </span>
      ))}
      {dots.map((d, i) => (
        <div
          key={i}
          className="aud-radar-anim"
          style={{
            position: "absolute",
            top: d.top,
            left: d.left,
            width: d.size,
            height: d.size,
            borderRadius: "50%",
            background: d.color,
            boxShadow: `0 0 12px ${d.color}`,
            opacity: 0.55,
            animation: `particleFloat ${d.dur} ${d.delay} ease-in-out infinite`,
            "--tx": d.tx,
            "--ty": d.ty,
          }}
        />
      ))}
      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        className="aud-radar-anim"
        style={{
          position: "absolute",
          bottom: 0,
          left: "-3%",
          width: "106%",
          height: 150,
          maxWidth: "none",
          animation: "bgWaveSway 11s ease-in-out infinite",
        }}
      >
        <path
          d="M0,100 C320,180 640,55 980,130 C1220,185 1350,110 1440,85 L1440,200 L0,200 Z"
          fill="#0194B4"
          fillOpacity="0.08"
        />
        <path
          d="M0,138 C360,195 720,105 1100,162 C1280,190 1380,145 1440,128 L1440,200 L0,200 Z"
          fill="#F4BE38"
          fillOpacity="0.09"
        />
      </svg>
    </div>
  );
}

function Avatar({ src, size = 50, ring = "#172B3A", tick }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", border: `2px solid ${ring}`, background: "#ffffff", flexShrink: 0, boxShadow: "0 2px 8px rgba(15,23,42,0.06)" }}>
      <img src={src} alt="" key={tick} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </div>
  );
}

function ScoreBar({ score, maxScore, color = GOLD, delay = 0 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(maxScore > 0 ? (score / maxScore) * 100 : 0), delay + 200);
    return () => clearTimeout(t);
  }, [score, maxScore, delay]);
  return (
    <div style={{ height:3, background:"rgba(255,255,255,0.10)", borderRadius:99, overflow:"hidden", width:"100%" }}>
      <div style={{ height:"100%", width:`${width}%`, background:`linear-gradient(90deg,${color}88,${color})`, borderRadius:99, transition:"width 1.4s cubic-bezier(0.22,1,0.36,1)", boxShadow:`0 0 8px ${color}55` }} />
    </div>
  );
}


/* ─── 3D CARTOON GAMING ILLUSTRATIONS ────────────────────────────────────── */

// 🏆 3D Trophy Illustration
const Trophy3D = ({ size = 74 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" style={{ filter: "drop-shadow(0 10px 18px rgba(234, 179, 8, 0.45))" }}>
    <defs>
      <linearGradient id="goldCup" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fffbeb" />
        <stop offset="25%" stopColor="#E2E8F0" />
        <stop offset="60%" stopColor="#facc15" />
        <stop offset="90%" stopColor="#ca8a04" />
        <stop offset="100%" stopColor="#0194B4" />
      </linearGradient>
      <linearGradient id="goldRim" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="50%" stopColor="#0194B4" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
      <linearGradient id="pedestal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0194B4" />
        <stop offset="50%" stopColor="#4f46e5" />
        <stop offset="100%" stopColor="#312e81" />
      </linearGradient>
    </defs>
    {/* Base Pedestal */}
    <rect x="28" y="78" width="44" height="12" rx="4" fill="url(#pedestal)" stroke="#818cf8" strokeWidth="1.5" />
    <rect x="34" y="68" width="32" height="11" rx="3" fill="#4338ca" />
    <polygon points="44,52 56,52 53,68 47,68" fill="url(#goldCup)" />
    {/* Left Handle */}
    <path d="M 28 26 C 14 26 14 46 29 48" fill="none" stroke="url(#goldCup)" strokeWidth="6" strokeLinecap="round" />
    {/* Right Handle */}
    <path d="M 72 26 C 86 26 86 46 71 48" fill="none" stroke="url(#goldCup)" strokeWidth="6" strokeLinecap="round" />
    {/* Main Cup Body */}
    <path d="M 26 20 C 26 46 38 54 50 54 C 62 54 74 46 74 20 Z" fill="url(#goldCup)" stroke="#ca8a04" strokeWidth="1.5" />
    {/* Top Rim */}
    <ellipse cx="50" cy="20" rx="24" ry="5.5" fill="url(#goldRim)" stroke="#eab308" strokeWidth="1.5" />
    {/* Specular Glint */}
    <path d="M 33 24 Q 38 42 45 48" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.75" fill="none" />
    {/* Embossed Star on Trophy */}
    <polygon points="50,28 52.5,34 59,34.5 54,39 55.5,45.5 50,42 44.5,45.5 46,39 41,34.5 47.5,34" fill="#ffffff" opacity="0.95" />
  </svg>
);

// ❓ 3D Question Mark Block
const QuestionBlock3D = ({ size = 68 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" style={{ filter: "drop-shadow(0 10px 18px rgba(234, 179, 8, 0.45))" }}>
    <defs>
      <linearGradient id="qTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#0194B4" />
      </linearGradient>
      <linearGradient id="qLeft" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#eab308" />
      </linearGradient>
      <linearGradient id="qRight" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ca8a04" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
    </defs>
    {/* Top Face */}
    <polygon points="50,14 84,31 50,48 16,31" fill="url(#qTop)" stroke="#E2E8F0" strokeWidth="1" />
    {/* Left Face */}
    <polygon points="16,31 50,48 50,86 16,69" fill="url(#qLeft)" stroke="#eab308" strokeWidth="1" />
    {/* Right Face */}
    <polygon points="50,48 84,31 84,69 50,86" fill="url(#qRight)" stroke="#ca8a04" strokeWidth="1" />
    {/* Corner Rivets */}
    <circle cx="22" cy="35" r="2.2" fill="#01738D" opacity="0.6" />
    <circle cx="44" cy="46" r="2.2" fill="#01738D" opacity="0.6" />
    <circle cx="22" cy="65" r="2.2" fill="#01738D" opacity="0.6" />
    <circle cx="44" cy="79" r="2.2" fill="#01738D" opacity="0.6" />
    {/* White 3D Question Mark on Left Face */}
    <text
      x="33"
      y="66"
      textAnchor="middle"
      fill="#ffffff"
      fontFamily="'DM Sans', sans-serif"
      fontWeight="900"
      fontSize="27"
      style={{ filter: "drop-shadow(1px 2px 2px rgba(113, 63, 18, 0.8))" }}
      transform="skewY(18) scale(0.9, 1)"
    >
      ?
    </text>
  </svg>
);

// 🎮 3D Arcade Gamepad Controller
const GameController3D = ({ size = 80 }) => (
  <svg width={size} height={size * 0.72} viewBox="0 0 110 80" fill="none" style={{ filter: "drop-shadow(0 10px 20px rgba(99, 102, 241, 0.45))" }}>
    <defs>
      <linearGradient id="padBody" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#818cf8" />
        <stop offset="45%" stopColor="#0194B4" />
        <stop offset="100%" stopColor="#4338ca" />
      </linearGradient>
      <linearGradient id="padRim" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#a5b4fc" />
        <stop offset="100%" stopColor="#312e81" />
      </linearGradient>
    </defs>
    {/* Shoulder Triggers */}
    <rect x="22" y="8" width="18" height="8" rx="3" fill="#4338ca" />
    <rect x="70" y="8" width="18" height="8" rx="3" fill="#4338ca" />
    {/* Controller Body */}
    <path
      d="M 28 14 C 40 14 48 20 55 20 C 62 20 70 14 82 14 C 98 14 104 28 102 52 C 100 68 88 74 76 66 C 66 60 62 58 55 58 C 48 58 44 60 34 66 C 22 74 10 68 8 52 C 6 28 12 14 28 14 Z"
      fill="url(#padBody)"
      stroke="url(#padRim)"
      strokeWidth="2.5"
    />
    {/* Specular Highlight */}
    <path d="M 26 19 C 38 19 46 24 55 24 C 64 24 72 19 84 19" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.65" fill="none" />
    {/* D-Pad on Left */}
    <g transform="translate(26, 32)">
      <rect x="-3" y="-10" width="6" height="20" rx="2" fill="#1e1b4b" />
      <rect x="-10" y="-3" width="20" height="6" rx="2" fill="#1e1b4b" />
      <circle cx="0" cy="0" r="2.5" fill="#4338ca" />
    </g>
    {/* 4 Candy Action Buttons on Right */}
    <circle cx="78" cy="28" r="4" fill="#F4BE38" stroke="#FFF6D9" strokeWidth="1" style={{ filter: "drop-shadow(0 2px 4px rgba(244,63,94,0.6))" }} />
    <circle cx="86" cy="35" r="4" fill="#06b6d4" stroke="#cffafe" strokeWidth="1" style={{ filter: "drop-shadow(0 2px 4px rgba(6,182,212,0.6))" }} />
    <circle cx="78" cy="42" r="4" fill="#10b981" stroke="#d1fae5" strokeWidth="1" style={{ filter: "drop-shadow(0 2px 4px rgba(16,185,129,0.6))" }} />
    <circle cx="70" cy="35" r="4" fill="#facc15" stroke="#fef9c3" strokeWidth="1" style={{ filter: "drop-shadow(0 2px 4px rgba(250,204,21,0.6))" }} />
    {/* Middle Home / Pause Pills */}
    <rect x="48" y="34" width="6" height="3" rx="1.5" fill="#c7d2fe" transform="rotate(-20 51 35.5)" />
    <rect x="56" y="34" width="6" height="3" rx="1.5" fill="#c7d2fe" transform="rotate(-20 59 35.5)" />
  </svg>
);

// 🚀 3D Colorful Mini Rocket
const Rocket3D = ({ size = 70 }) => (
  <svg width={size} height={size} viewBox="0 0 90 90" fill="none" style={{ filter: "drop-shadow(0 10px 18px rgba(244, 63, 94, 0.45))" }}>
    <defs>
      <linearGradient id="rocketBody" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#f1f5f9" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
      <linearGradient id="rocketNose" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F4BE38" />
        <stop offset="100%" stopColor="#be123c" />
      </linearGradient>
      <linearGradient id="fireGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0194B4" />
        <stop offset="60%" stopColor="#f97316" />
        <stop offset="100%" stopColor="#ef4444" />
      </linearGradient>
    </defs>
    <g transform="rotate(-45 45 45)">
      {/* Thruster Flame */}
      <polygon points="40,68 45,86 50,68" fill="url(#fireGrad)" />
      <polygon points="42,68 45,78 48,68" fill="#ffffff" />
      {/* Nozzle */}
      <rect x="40" y="64" width="10" height="5" rx="1" fill="#475569" />
      {/* Left Fin */}
      <path d="M 33 50 L 22 66 L 35 62 Z" fill="url(#rocketNose)" stroke="#9f1239" strokeWidth="1" />
      {/* Right Fin */}
      <path d="M 57 50 L 68 66 L 55 62 Z" fill="url(#rocketNose)" stroke="#9f1239" strokeWidth="1" />
      {/* Fuselage */}
      <path d="M 33 34 Q 33 64 35 64 L 55 64 Q 57 64 57 34 Z" fill="url(#rocketBody)" stroke="#94a3b8" strokeWidth="1.5" />
      {/* Nosecone */}
      <path d="M 33 34 Q 45 10 57 34 Z" fill="url(#rocketNose)" stroke="#9f1239" strokeWidth="1" />
      {/* Cyan Porthole Window */}
      <circle cx="45" cy="42" r="7" fill="#06b6d4" stroke="#e0f2fe" strokeWidth="2.5" />
      <circle cx="43" cy="40" r="2" fill="#ffffff" />
    </g>
  </svg>
);

// ⭐ 3D Sparkling Star & Gem Accents
const StarGem3D = ({ size = 32, color = "#facc15" }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" style={{ filter: `drop-shadow(0 4px 10px ${color}88)` }}>
    <polygon points="20,2 25,15 38,20 25,25 20,38 15,25 2,20 15,15" fill={color} />
    <circle cx="20" cy="20" r="4" fill="#ffffff" />
  </svg>
);


function QRPanel({ sessionCode }) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  const handleCopyPin = () => {
    if (!sessionCode) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(sessionCode));
      } else {
        const ta = document.createElement("textarea");
        ta.value = String(sessionCode);
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.warn("Copy failed:", e);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, width: "100%" }}>
      {/* Game Station Header */}
      <div style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "4px 4px 10px",
        borderBottom: "2px solid #f1f5f9"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Gamepad2 size={16} color="#0194B4" />
          <span style={{
            fontSize: 11,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: "#172B3A",
            fontFamily: "'DM Mono',monospace",
            fontWeight: 900
          }}>
            JOIN GAME
          </span>
        </div>
        <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10,
          fontFamily: "'DM Mono',monospace",
          color: "#059669",
          fontWeight: 800,
          background: "#ecfdf5",
          padding: "3px 9px",
          borderRadius: 99,
          border: "1.5px solid #a7f3d0"
        }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px #10b981" }} />
          LIVE
        </span>
      </div>

      {/* Playful Game-Frame QR Code Card */}
      <div style={{
        background: "#ffffff",
        border: "2px solid #c7d2fe",
        borderRadius: 20,
        padding: "14px 12px",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        boxSizing: "border-box",
        boxShadow: "0 6px 20px rgba(99, 102, 241, 0.08)",
        position: "relative"
      }}>
        <div style={{
          borderRadius: 14,
          overflow: "hidden",
          padding: 4,
          background: "#ffffff"
        }}>
          <QRCode
            value={`${window.location.origin}/join/details?code=${sessionCode}`}
            size={168}
            qrStyle="squares"
            bgColor="#ffffff"
            fgColor="#172B3A"
            style={{ display: "block", width: "100%", height: "auto" }}
          />
        </div>
        <span style={{
          marginTop: 10,
          fontSize: 11,
          fontFamily: "'DM Sans',sans-serif",
          fontWeight: 800,
          color: "#475569",
          textAlign: "center",
          display: "flex",
          alignItems: "center",
          gap: 5
        }}>
          <Smartphone size={14} color="#0194B4" /> <span>Scan with camera to play</span>
        </span>
      </div>

      {/* Clickable Ocean Blue GAME PIN Card (Click PIN to Copy) */}
      <button
        type="button"
        onClick={handleCopyPin}
        data-testid="game-pin-copy-btn"
        title="Click PIN to copy"
        aria-label={`Copy game PIN ${sessionCode}`}
        style={{
          width: "100%",
          background: copied ? "#059669" : "#0194B4",
          border: copied ? "1.5px solid #047857" : "1.5px solid #01738D",
          borderRadius: 14,
          padding: "16px 10px",
          textAlign: "center",
          boxSizing: "border-box",
          boxShadow: copied
            ? "0 6px 20px rgba(16, 185, 129, 0.28)"
            : "0 6px 20px rgba(1, 148, 180, 0.20)",
          position: "relative",
          overflow: "hidden",
          cursor: "pointer",
          transition: "background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease",
          transform: copied ? "scale(1.02)" : "scale(1)",
        }}
      >
        <div style={{
          color: "#E6F7FA",
          fontFamily: "'DM Mono',monospace",
          fontSize: 11,
          letterSpacing: 3,
          textTransform: "uppercase",
          marginBottom: 4,
          fontWeight: 800,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6
        }}>
          {copied ? (
            <>
              <Check size={13} color="#FFFFFF" /> <span>COPIED!</span>
            </>
          ) : (
            <>
              <Zap size={13} color="#F4BE38" /> <span>GAME PIN</span>
            </>
          )}
        </div>
        <div style={{
          color: "#FFFFFF",
          fontSize: 36,
          fontFamily: "'DM Mono',monospace",
          fontWeight: 900,
          letterSpacing: 6,
          lineHeight: 1.1,
        }}>
          {sessionCode}
        </div>
      </button>
    </div>
  );
}

function VoteChoiceButtons({ choices, shuffledChoices, onVote, votedChoiceId, counts }) {
  const displayChoices = shuffledChoices.length ? shuffledChoices : choices;
  const totalVotes = Object.values(counts).reduce((a, b) => a + b, 0);
  const [animWidths, setAnimWidths] = useState({});

  useEffect(() => {
    const next = {};
    displayChoices.forEach(c => {
      next[c.id] = totalVotes > 0 ? Math.max(2, ((counts[c.id] || 0) / totalVotes) * 100) : 0;
    });
    const t = setTimeout(() => setAnimWidths(next), 120);
    return () => clearTimeout(t);
  }, [counts, totalVotes]);

  return (
    <div className="aud-choice-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
      {displayChoices.map((c, i) => {
        const cfg = CHOICE_CONFIG[i % 4];
        const isVoted = votedChoiceId === c.id;
        const isOther = votedChoiceId !== null && !isVoted;
        const voteCount = counts[c.id] || 0;
        const barW = animWidths[c.id] || 0;
        const pct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

        return (
          <div
            key={c.id}
            className="aud-choice-card"
            onClick={() => onVote && onVote(c.id)}
            style={{
              position: "relative",
              overflow: "hidden",
              background: isVoted ? cfg.lightBg : "#ffffff",
              border: isVoted ? `3px solid ${cfg.accent}` : `2px solid ${cfg.border}`,
              borderBottom: `5px solid ${cfg.accent}`,
              borderRadius: 20,
              padding: "22px 24px",
              transition: "all .2s cubic-bezier(0.34, 1.56, 0.64, 1)",
              display: "flex",
              alignItems: "center",
              gap: 18,
              textAlign: "left",
              opacity: isOther ? 0.6 : 1,
              transform: isVoted ? "scale(1.02) translateY(-2px)" : "scale(1)",
              boxShadow: isVoted
                ? `0 12px 28px -4px ${cfg.glow}`
                : "0 4px 16px rgba(15, 23, 42, 0.04)",
              cursor: onVote ? "pointer" : "default",
              minHeight: 104,
              boxSizing: "border-box",
            }}
          >
            {/* Poll animated progress fill */}
            <div style={{
              position: "absolute",
              left: 0, top: 0, bottom: 0,
              width: `${barW}%`,
              background: cfg.glow,
              borderRadius: "18px 0 0 18px",
              transition: "width 0.9s cubic-bezier(0.22,1,0.36,1)",
              pointerEvents: "none",
              opacity: totalVotes > 0 ? 1 : 0,
            }} />

            {/* Choice symbol badge */}
            <div className="aud-choice-badge" style={{
              width: 56, height: 56, borderRadius: 16, flexShrink: 0,
              background: cfg.badgeBg,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 24, fontFamily: "'DM Mono',monospace", fontWeight: 900,
              color: cfg.badgeColor,
              boxShadow: `0 4px 14px ${cfg.glow}`,
              position: "relative",
              zIndex: 2,
              lineHeight: 1,
            }}>
              <span>{cfg.glyph}</span>
            </div>

            {/* Choice Text */}
            <div style={{
              flex: 1,
              position: "relative",
              zIndex: 2,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 6,
            }}>
              <span style={{
                fontSize: "clamp(18px, 2.3vw, 24px)",
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 800,
                color: "#172B3A",
                lineHeight: 1.35,
                wordBreak: "break-word",
              }}>
                {c.text}
              </span>
              {totalVotes > 0 && (
                <div style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 10,
                  fontSize: 13,
                  fontFamily: "'DM Mono',monospace",
                  color: "#64748b",
                }}>
                  <span style={{ fontSize: 16, fontWeight: 900, color: cfg.accent }}>{pct}%</span>
                  <span style={{ fontWeight: 600 }}>({voteCount} {voteCount === 1 ? "vote" : "votes"})</span>
                </div>
              )}
            </div>

            {/* Checkmark when user voted for this */}
            {isVoted && (
              <div style={{
                position: "relative",
                zIndex: 2,
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: cfg.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
                boxShadow: `0 2px 8px ${cfg.glow}`
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function VoteBarGraph({ choices, shuffledChoices, counts, phase }) {
  const displayChoices = shuffledChoices.length ? shuffledChoices : choices;
  const totalVotes = Object.values(counts).reduce((a, b) => a + b, 0);
  const showCorrect = phase === "correct" || phase === "answers_revealed";
  const [animHeights, setAnimHeights] = useState({});

  useEffect(() => {
    const next = {};
    displayChoices.forEach(c => { 
      next[c.id] = totalVotes > 0 ? Math.max(2, ((counts[c.id] || 0) / totalVotes) * 100) : 0;
    });
    const t = setTimeout(() => setAnimHeights(next), 120);
    return () => clearTimeout(t); 
  }, [counts, totalVotes]);

  return (
    <div style={{ background: "#ffffff", border: "2px solid #e2e8f0", borderRadius: 20, padding: "20px 22px 18px", boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)" }}>
      {/* header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <BarChart3 size={14} color="#0194B4" />
          <span style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#64748b", fontFamily: "'DM Mono',monospace", fontWeight: 800 }}>LIVE VOTES</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 18, fontFamily: "'DM Mono',monospace", fontWeight: 900, color: "#172B3A" }}>{totalVotes}</span>
          <span style={{ fontSize: 12, color: "#64748b", fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>votes cast</span>
        </div>
      </div>

      {/* 4 bars in one row */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${displayChoices.length}, 1fr)`, gap: 12, alignItems: "flex-end", height: 260 }}>
        {displayChoices.map((c, i) => {
          const cfg = CHOICE_CONFIG[i % 4];
          const v = counts[c.id] || 0;
          const h = animHeights[c.id] || 0;
          const isCorrect = c.is_correct;
          const barBg = showCorrect
            ? (isCorrect ? "#10b981" : "#cbd5e1")
            : cfg.badgeBg;

          return (
            <div key={c.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
              {/* vote count */}
              <span style={{ fontSize: 13, fontFamily: "'DM Mono',monospace", fontWeight: 800, color: showCorrect ? (isCorrect ? "#059669" : "#94a3b8") : cfg.accent, opacity: v > 0 ? 1 : 0, transition: "opacity 0.3s" }}>
                {v}
              </span>
              {/* bar */}
              <div style={{ width: "52%", background: "#f8fafc", border: "1.5px solid #e2e8f0", borderRadius: "10px 10px 6px 6px", flex: 1, display: "flex", alignItems: "flex-end", overflow: "hidden" }}>
                <div style={{ width: "100%", height: `${h}%`, borderRadius: "8px 8px 0 0", background: barBg, transition: "height 0.9s cubic-bezier(0.22,1,0.36,1), background 0.5s ease" }} />
              </div>
              {/* symbol badge */}
              <div style={{ width: 32, height: 32, borderRadius: 10, background: showCorrect ? (isCorrect ? "#10b981" : "#f1f5f9") : cfg.badgeBg, border: `1.5px solid ${showCorrect && isCorrect ? "#059669" : cfg.border}`, display: "flex", alignItems: "center", justifyContent: "center", color: showCorrect && isCorrect ? "#ffffff" : cfg.badgeColor, fontSize: 15, fontFamily: "'DM Mono',monospace", fontWeight: 800, lineHeight: 1, transition: "all 0.4s ease" }}>
                {cfg.glyph}
              </div>
              {/* correct tick */}
              <span style={{ fontSize: 10, fontFamily: "'DM Mono',monospace", letterSpacing: 1, color: "#059669", fontWeight: 900, visibility: showCorrect && isCorrect ? "visible" : "hidden" }}>✓</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AnswerRevealPanel({ currentQuestion, shuffledChoices, counts }) {
  if (!currentQuestion) return null;
  const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const displayChoices = shuffledChoices.length ? shuffledChoices : currentQuestion.choices;
  const correctChoice = displayChoices.find(c => c.is_correct);
  const correctCount = displayChoices.filter(c => c.is_correct).reduce((s, c) => s + (counts[c.id] || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 20, maxWidth: 1040, width: "100%", margin: "0 auto", padding: "10px 0" }}>
      {/* Question Hero Card */}
      <div
        className="aud-hero-card"
        style={{
          background: "#ffffff",
          border: "2.5px solid #0194B4",
          borderRadius: 24,
          padding: "32px 42px",
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06), 0 0 20px rgba(253, 224, 71, 0.2)",
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
          <span style={{
            fontSize: 11, letterSpacing: 2, textTransform: "uppercase",
            color: "#172B3A", fontFamily: "'DM Mono',monospace", fontWeight: 900,
            background: "linear-gradient(135deg, #E6F7FA 0%, #F4BE38 100%)",
            border: "1.5px solid #0194B4", borderRadius: 99, padding: "5px 18px",
            boxShadow: "0 2px 8px rgba(253, 224, 71, 0.3)"
          }}>
            ROUND RESULTS • ANSWER REVEALED
          </span>
        </div>
        <h2 style={{ color: "#172B3A", fontSize: "clamp(24px, 3.2vw, 36px)", margin: 0, fontFamily: "'DM Sans',sans-serif", fontWeight: 800, lineHeight: 1.35, letterSpacing: "-0.02em" }}>
          {currentQuestion.text}
        </h2>
      </div>

      {/* 4 Choices Grid (Game show style) */}
      <div className="aud-choice-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 16 }}>
        {displayChoices.map((choice, index) => {
          const cfg = CHOICE_CONFIG[index % 4];
          const isCorrect = choice.is_correct;
          const voteCount = counts[choice.id] || 0;
          const pct = Math.round((voteCount / total) * 100);

          return (
            <div
              key={choice.id}
              className="aud-choice-card"
              style={{
                position: "relative",
                overflow: "hidden",
                borderRadius: 20,
                padding: "24px 28px",
                minHeight: 104,
                background: isCorrect ? "#ecfdf5" : "#ffffff",
                border: isCorrect ? "3px solid #10b981" : "1.5px solid #e2e8f0",
                borderBottom: isCorrect ? "5px solid #059669" : "4px solid #cbd5e1",
                boxShadow: isCorrect
                  ? "0 10px 32px rgba(16, 185, 129, 0.25)"
                  : "0 4px 16px rgba(15, 23, 42, 0.02)",
                animation: `fadeUp 0.35s ${index * 0.05}s ease both`,
                opacity: isCorrect ? 1 : 0.5,
                transform: isCorrect ? "scale(1.02)" : "scale(1)",
                display: "flex",
                alignItems: "center",
                gap: 20,
                boxSizing: "border-box"
              }}
            >
              {/* Animated Progress Fill */}
              <div style={{
                position: "absolute", left: 0, bottom: 0, height: 5, width: `${pct}%`,
                background: isCorrect ? "#10b981" : "#cbd5e1",
                transition: "width 0.8s ease"
              }} />

              {/* Symbol badge */}
              <div className="aud-choice-badge" style={{
                width: 52, height: 52, borderRadius: 16, flexShrink: 0,
                background: isCorrect ? "#10b981" : cfg.badgeBg,
                border: `1.5px solid ${isCorrect ? "#059669" : cfg.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: isCorrect ? "#ffffff" : cfg.badgeColor,
                fontSize: 24, fontFamily: "'DM Mono',monospace", fontWeight: 900,
                boxShadow: isCorrect ? "0 4px 14px rgba(16, 185, 129, 0.35)" : `0 2px 8px ${cfg.glow}`,
                lineHeight: 1
              }}>
                <span>{cfg.glyph}</span>
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  color: isCorrect ? "#064e3b" : "#172B3A",
                  fontSize: "clamp(18px, 2.3vw, 24px)",
                  fontFamily: "'DM Sans',sans-serif",
                  fontWeight: isCorrect ? 900 : 700,
                  lineHeight: 1.35
                }}>
                  {choice.text}
                </div>
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  {isCorrect ? (
                    <span style={{
                      color: "#047857",
                      fontSize: 11, fontFamily: "'DM Mono',monospace", fontWeight: 900, letterSpacing: 1.2, textTransform: "uppercase",
                      display: "inline-flex", alignItems: "center", gap: 5,
                      background: "#d1fae5", padding: "3px 10px", borderRadius: 99, border: "1px solid #6ee7b7"
                    }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      CORRECT ANSWER
                    </span>
                  ) : (
                    <span />
                  )}
                  <span style={{
                    color: isCorrect ? "#065f46" : "#64748b",
                    fontSize: 13, fontFamily: "'DM Mono',monospace", fontWeight: isCorrect ? 800 : 500
                  }}>
                    {pct}% ({voteCount} {voteCount === 1 ? "vote" : "votes"})
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Correct answer celebratory summary banner */}
      {correctChoice && (
        <div className="aud-reveal-banner" style={{
          background: "#ffffff",
          border: "2px solid #a7f3d0",
          borderRadius: 18,
          padding: "16px 26px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: "0 6px 20px rgba(16, 185, 129, 0.15)",
          animation: "fadeUp 0.4s ease both"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 38, height: 38, borderRadius: "50%",
              background: "#10b981",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#ffffff", flexShrink: 0,
              boxShadow: "0 4px 12px rgba(16, 185, 129, 0.4)"
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div>
              <span style={{ fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: "#047857", fontFamily: "'DM Mono',monospace", fontWeight: 900, marginRight: 8 }}>
                CORRECT ANSWER:
              </span>
              <span style={{ fontSize: 18, fontFamily: "'DM Sans',sans-serif", fontWeight: 800, color: "#172B3A" }}>
                {correctChoice.text}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontFamily: "'DM Mono',monospace", color: "#047857", fontWeight: 800 }}>
            <span>{correctCount} {correctCount === 1 ? "player" : "players"}</span>
            <span style={{ color: "#a7f3d0" }}>•</span>
            <span style={{ color: "#065f46", fontWeight: 700, fontSize: 13 }}>{total > 0 ? Math.round((correctCount / total) * 100) : 0}% answered correctly</span>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionLeaderboard({ leaderboard, profileRerenderTick, getUserProfileData }) {
  const [vis, setVis] = useState(false);
  useEffect(() => { const t = setTimeout(() => setVis(true), 120); return () => clearTimeout(t); }, []);
  if (!leaderboard.length) return null;
  const maxScore = Math.max(1, leaderboard[0]?.score || 1);

  return (
    <div style={{ opacity: vis ? 1 : 0, transition: "opacity 0.35s ease" }}>
      <div className="aud-lb-card" style={{
        background: "#ffffff",
        border: "1.5px solid #CFE6EE",
        borderRadius: 22,
        boxShadow: "0 12px 36px rgba(1, 148, 180, 0.10)",
        padding: "20px 24px",
        maxHeight: "calc(100vh - 90px)",
        overflowY: "auto",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, paddingBottom: 12, borderBottom: "1.5px solid #EEF5F8" }}>
          <span style={{ fontSize: 12, letterSpacing: 2, textTransform: "uppercase", color: "#172B3A", fontFamily: "'DM Mono',monospace", fontWeight: 900 }}>
            CURRENT STANDINGS
          </span>
          <span style={{ fontSize: 12, color: "#01738D", fontFamily: "'DM Mono',monospace", fontWeight: 700 }}>
            {leaderboard.length} Ranked {leaderboard.length === 1 ? "Player" : "Players"}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {leaderboard.slice(0, 10).map((p, i) => {
            const pd = getUserProfileData(p.username, p.avatar_id || 0, p.avatar_url || null);
            const score = Number(p.score ?? 0);
            const barPct = Math.round((score / maxScore) * 100);
            const rowTheme =
              i === 0
                ? { bg: "linear-gradient(90deg, #FEF9E7 0%, #E6F7FA 100%)", border: "1.5px solid #0194B4", rankBg: "#172B3A", rankColor: "#F4BE38", avatarBorder: "#F4BE38", barColor: "#0194B4" }
                : i === 1
                ? { bg: "#F8FAFC", border: "1.5px solid #CBD5E1", rankBg: "#E2E8F0", rankColor: "#334155", avatarBorder: "#94A3B8", barColor: "#64748B" }
                : i === 2
                ? { bg: "#FFF7ED", border: "1.5px solid #FDBA74", rankBg: "#FFEDD5", rankColor: "#C2410C", avatarBorder: "#D97706", barColor: "#D97706" }
                : { bg: "#F8FAFC", border: "1px solid #E2E8F0", rankBg: "#EEF2F6", rankColor: "#64748B", avatarBorder: "#CBD5E1", barColor: "#94A3B8" };

            return (
              <div
                key={p.id || p.username || i}
                className="aud-lb-row"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "11px 16px",
                  background: rowTheme.bg,
                  border: rowTheme.border,
                  borderRadius: 14,
                }}
              >
                <div style={{
                  minWidth: 36,
                  height: 28,
                  borderRadius: 99,
                  background: rowTheme.rankBg,
                  color: rowTheme.rankColor,
                  fontFamily: "'DM Mono',monospace",
                  fontSize: 12,
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}>
                  #{i + 1}
                </div>

                <div style={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: `2px solid ${rowTheme.avatarBorder}`,
                  flexShrink: 0,
                  background: "#ffffff",
                }}>
                  <img src={pd.src} alt="" key={profileRerenderTick} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    color: "#172B3A",
                    fontSize: i === 0 ? 15.5 : 14,
                    fontFamily: "'DM Sans',sans-serif",
                    fontWeight: i < 3 ? 800 : 700,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    marginBottom: 4,
                  }}>
                    {p.username}
                  </div>
                  <div style={{ height: 4, width: "100%", background: "rgba(15, 23, 42, 0.08)", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${barPct}%`, background: rowTheme.barColor, borderRadius: 99, transition: "width 0.4s ease" }} />
                  </div>
                </div>

                <div style={{
                  fontFamily: "'DM Mono',monospace",
                  fontSize: i === 0 ? 15 : 14,
                  fontWeight: 900,
                  color: "#172B3A",
                  flexShrink: 0,
                }}>
                  {score.toLocaleString()} <span style={{ fontSize: 11, color: "#64748B", fontWeight: 700 }}>pts</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function deterministicPosition(username, sessionCode, index, total) {
  const safeName = String(username || "player");
  const seed = `${safeName}::${sessionCode}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
  h ^= index * 2654435761; h = h >>> 0;
  const width  = typeof window !== "undefined" ? window.innerWidth  : 1200;
  const height = typeof window !== "undefined" ? window.innerHeight : 760;
  const maxX = Math.max(130, Math.min(310, (width  - 320) * 0.34));
  const maxY = Math.max(100, Math.min(220, (height - 240) * 0.34));
  const r1 = (h & 0xffff) / 0xffff;
  const r2 = ((h >>> 16) & 0xffff) / 0xffff;
  const goldenAngle = 2.39996;
  const angle  = index * goldenAngle + r1 * 0.8;
  
  // Balanced radial distribution so 1 or few players sit comfortably in middle orbit
  let radius;
  if (total <= 1) {
    radius = 0.46;
  } else if (total <= 3) {
    radius = 0.38 + index * 0.12 + r2 * 0.08;
  } else if (total <= 8) {
    radius = 0.30 + (index / total) * 0.46 + r2 * 0.10;
  } else {
    radius = 0.26 + Math.sqrt((index + 1) / total) * 0.62 + r2 * 0.10;
  }
  return { x: Math.round(Math.cos(angle) * maxX * radius), y: Math.round(Math.sin(angle) * maxY * radius) };
}

/* ─── MAIN COMPONENT ─────────────────────────────────────────────── */
export default function AudienceDisplay() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const { theme: activeBgTheme, setThemePayload } = useBackgroundTheme();
  const normCode = String(sessionCode || "").trim().toUpperCase();
  const isStoredEnded = () => {
    try {
      return (
        sessionStorage.getItem(`active_ended_${sessionCode}`) === "true" ||
        sessionStorage.getItem(`session_ended_${normCode}`) === "true" ||
        localStorage.getItem(`session_ended_${normCode}`) === "true" ||
        localStorage.getItem(`active_ended_${sessionCode}`) === "true"
      );
    } catch { return false; }
  };
  const [participants, setParticipants]       = useState([]);
  const [lobbyPage, setLobbyPage]             = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [counts, setCounts]                   = useState({});
  const [shuffledChoices, setShuffledChoices] = useState([]);
  const [timeLeft, setTimeLeft]               = useState(0);
  const [totalTime, setTotalTime]             = useState(20);
  const [leaderboard, setLeaderboard]         = useState([]);
  const [finalResults, setFinalResults]       = useState([]);
  const [session, setSession]                 = useState(null);
  const [quizEnded, setQuizEnded]             = useState(false);
  const [emojiReactions, setEmojiReactions]   = useState([]);
  const [finalRevealStep, setFinalRevealStep] = useState(() => (isStoredEnded() ? 3 : 0));
  const [wordCounts, setWordCounts]           = useState({});
  const [chatMessages, setChatMessages]       = useState([]);
  const [profileRerenderTick, setProfileRerenderTick] = useState(0);
  const [votedChoiceId, setVotedChoiceId]     = useState(null);
  const [gameStartInfo, setGameStartInfo]     = useState(null);
  const [phase, setPhase]                     = useState(() => (isStoredEnded() ? "final" : "lobby"));
  const phaseRef                               = useRef(isStoredEnded() ? "final" : "lobby");
  const setPhaseGuarded = (next) => {
    if (isStoredEnded() && next !== "final") return;
    if (next === "final") {
      try {
        sessionStorage.setItem(`active_ended_${sessionCode}`, "true");
        sessionStorage.setItem(`session_ended_${normCode}`, "true");
      } catch {}
    }
    phaseRef.current = next;
    setPhase(next);
  };

  const deadlineRef              = useRef(null);
  const totalTimeRef             = useRef(20);
  const wsRef                    = useRef(null);
  const participantsIntervalRef  = useRef(null);
  const timerRAFRef              = useRef(null);
  const sessionStatusIntervalRef = useRef(null);
  const isConnectingRef          = useRef(false);
  const isFinalRef               = useRef(false);
  const finalSequenceStartedRef  = useRef(false);
  const finalTimersRef           = useRef([]);
  const pollingStoppedRef        = useRef(false);
  const confettiTriggeredRef     = useRef(false);
  const countdownRetryRef        = useRef(null);

  const addToWordCloud = (text) => {
    if (!text || typeof text !== "string") return;
    const STOP = new Set(["the","and","for","you","with","this","that","are","was","were","your","our","to","of","in","on","at","is","it","be","as","by","or","an","a"]);
    const tokens = text.toLowerCase().replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(Boolean).filter(w => !STOP.has(w));
    if (!tokens.length) return;
    setWordCounts(prev => { const n={...prev}; tokens.forEach(t=>{n[t]=(n[t]||0)+1;}); return n; });
  };

  const getCurrentUsername = () => {
    try { const k=`playerName_${String(sessionCode||"").trim()}`; return (localStorage.getItem(k)||sessionStorage.getItem(k)||localStorage.getItem("playerName")||sessionStorage.getItem("playerName")||"").trim(); } catch { return ""; }
  };

  const getUserProfileData = (username, avatarId = 0, avatarUrl = null) => {
    if (avatarUrl) return { type: "image", src: avatarUrl };
    const cur=getCurrentUsername(), v=localStorage.getItem("profile_version")||"0", sess=String(sessionCode||"").trim();
    if (String(username)===String(cur)) {
      for (const key of [`profileImage_${sess}_${cur}`,`profileImage_${sess}`,"profileImage"]) {
        try { const d=sessionStorage.getItem(key)||localStorage.getItem(key); if(d) return {type:"image",src:d}; } catch {}
      }
    }
    return { type:"avatar", src:`${process.env.PUBLIC_URL}${AVATARS[(avatarId||0)%AVATARS.length]}?v=&rev=2${v}` };
  };

  const shuffleChoicesForUser = (q) => {
    try {
      return (q?.choices||[]).slice();
    } catch { return (q?.choices||[]).slice(); }
  };

  const stopAllPolling = () => {
    pollingStoppedRef.current=true;
    [participantsIntervalRef,sessionStatusIntervalRef].forEach(r=>{if(r.current){clearInterval(r.current);r.current=null;}});
  };

  const fetchParticipants = async () => {
    if (pollingStoppedRef.current) return;
    try { const r=await axios.get(apiUrl(`api/session/${sessionCode}/participants/`)); setParticipants(prev => mergeParticipants(prev, r.data||[])); } catch {}
  };

const fetchLeaderboard = async () => {
  try {
    const r = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
    setLeaderboard(prev => {
      const merged = mergeParticipants(prev, r.data || []);
      return merged.slice().sort((a, b) => b.score - a.score);
    });
    setParticipants(prev => mergeParticipants(prev, r.data || []));
  } catch {}
};

  useEffect(() => {
    if (phase !== "correct") return;
    const t = setTimeout(() => {
      if (phaseRef.current === "correct" && !isFinalRef.current) {
        fetchLeaderboard();
        setPhaseGuarded("leaderboard");
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [phase]);

  /* ─── Lobby page cycling ─────────────────────────────────────── */
  useEffect(() => {
    if (phase !== "lobby") return;
    const PAGE_SIZE = 28;
    const totalPages = Math.max(1, Math.ceil(participants.length / PAGE_SIZE));
    if (totalPages <= 1) { setLobbyPage(0); return; }
    const t = setInterval(() => { setLobbyPage(p => (p + 1) % totalPages); }, 3000);
    return () => clearInterval(t);
  }, [phase, participants.length]);

  const stopAllCircularAnimations = () => {};

  useEffect(()=>{
    if(phase==="final"){
      const t = setTimeout(()=>{
        if(confettiTriggeredRef.current)return;
        confettiTriggeredRef.current=true;
        triggerConfetti();
        setTimeout(()=>{confettiTriggeredRef.current=false;},8000);
      },150);
      return ()=>clearTimeout(t);
    }
  },[phase]);

  const triggerConfetti = () => {
    const canvas=document.createElement("canvas");
    canvas.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:999;";
    document.body.appendChild(canvas);
    canvas.width=window.innerWidth; canvas.height=window.innerHeight;
    const ctx=canvas.getContext && canvas.getContext("2d"); if(!ctx){ canvas.remove(); return; }
    const COLORS=["#0194B4","#F4BE38","#01738D","#FFF6D9","#16A34A","#FFFFFF"];
    let pts=[];
    // Launch confetti bursts from Left, Center, and Right
    const burst=(x,y,angleMin,angleMax,n=110)=>{
      for(let i=0;i<n;i++){
        const a=angleMin+Math.random()*(angleMax-angleMin);
        const sp=7+Math.random()*16;
        pts.push({
          x, y,
          vx:Math.cos(a)*sp,
          vy:Math.sin(a)*sp - 4,
          w:11+Math.random()*14,
          h:7+Math.random()*9,
          g:0.22+Math.random()*0.15,
          rot:Math.random()*360,
          rv:(Math.random()-0.5)*10,
          sway:Math.random()*0.06,
          op:1,
          fade:0.004+Math.random()*0.004,
          c:COLORS[Math.floor(Math.random()*COLORS.length)]
        });
      }
    };
    // Simultaneous Left, Center, Right popper launches
    burst(canvas.width*0.10, canvas.height*0.35, -Math.PI*0.45, Math.PI*0.15, 110);
    burst(canvas.width*0.50, canvas.height*0.25, -Math.PI*0.85, -Math.PI*0.15, 130);
    burst(canvas.width*0.90, canvas.height*0.35, Math.PI*0.85, Math.PI*1.45, 110);

    // Continuous falling shower from top across Left, Center, and Right
    const showerInterval = setInterval(()=>{
      for(let i=0;i<18;i++){
        pts.push({
          x:Math.random()*canvas.width,
          y:-15 - Math.random()*30,
          vx:(Math.random()-0.5)*2.2,
          vy:2.5+Math.random()*3.5,
          w:11+Math.random()*14,
          h:7+Math.random()*9,
          g:0.04+Math.random()*0.04,
          rot:Math.random()*360,
          rv:(Math.random()-0.5)*8,
          sway:0.04+Math.random()*0.05,
          op:1,
          fade:0.003+Math.random()*0.003,
          c:COLORS[Math.floor(Math.random()*COLORS.length)]
        });
      }
    }, 140);

    let running=true;
    const loop=()=>{
      if(!running){clearInterval(showerInterval);canvas.remove();return;}
      ctx.clearRect(0,0,canvas.width,canvas.height);
      for(let i=pts.length-1;i>=0;i--){
        const p=pts[i];
        p.vy+=p.g;
        p.vx+=Math.sin(p.rot*0.05)*(p.sway||0);
        p.x+=p.vx;
        p.y+=p.vy;
        p.rot+=p.rv;
        if(p.y>canvas.height+20) p.op-=0.06;
        else p.op-=p.fade;
        if(p.op<=0){pts.splice(i,1);continue;}
        ctx.save();
        ctx.globalAlpha=Math.max(0,p.op);
        ctx.translate(p.x,p.y);
        ctx.rotate(p.rot*Math.PI/180);
        ctx.fillStyle=p.c;
        ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
        ctx.restore();
      }
      if(pts.length>0 || running) requestAnimationFrame(loop);
      else{clearInterval(showerInterval);canvas.remove();}
    };
    requestAnimationFrame(loop);
    setTimeout(()=>{clearInterval(showerInterval);setTimeout(()=>{running=false;},3500);},5500);
  };

  useEffect(()=>{
    if(phase==="final") {
      isFinalRef.current=true;
    } else {
      finalTimersRef.current.forEach(clearTimeout);
      finalTimersRef.current=[];
    }
  },[phase]);

  useEffect(()=>{
    return ()=>{
      finalTimersRef.current.forEach(clearTimeout);
      finalTimersRef.current=[];
    };
  },[]);

  useEffect(()=>{
    if(phase!=="final"||finalSequenceStartedRef.current) return;
    const count = finalResults.length > 0 ? finalResults.length : participants.length;
    if(count === 0) {
      if (finalTimersRef.current.length === 0) {
        const fallbackTimer = setTimeout(() => {
          if (!finalSequenceStartedRef.current) {
            finalSequenceStartedRef.current = true;
            setFinalRevealStep(3);
          }
        }, 600);
        finalTimersRef.current = [fallbackTimer];
      }
      return;
    }
    finalTimersRef.current.forEach(clearTimeout);
    finalTimersRef.current=[];
    finalSequenceStartedRef.current=true;
    const { steps, stepIntervalMs } = getPodiumRevealSchedule(count);
    setFinalRevealStep(0);
    finalTimersRef.current = steps.map((stepVal, idx) =>
      setTimeout(() => setFinalRevealStep(stepVal), 60 + idx * stepIntervalMs)
    );
  },[phase, finalResults.length, participants.length]);

  useEffect(()=>{
    const h=()=>{fetchParticipants();setProfileRerenderTick(v=>v+1);};
    window.addEventListener("profile:updated",h); return()=>window.removeEventListener("profile:updated",h);
  },[]);

  useEffect(()=>{
    let bc=null;
    const normCode = String(sessionCode || "").trim().toUpperCase();
    try {
      bc=new BroadcastChannel(`quiz_chat_${String(sessionCode||"")}`);
      bc.onmessage=(ev)=>{
        try {
          const data=ev?.data; if(!data) return;
          if(data.type==="game_start"){
            setGameStartInfo(prev => (prev?.started_at_ms && data.started_at_ms && prev.started_at_ms === data.started_at_ms ? prev : data));
            setPhaseGuarded("starting");
            stopAllPolling();
            return;
          }
          if(data.action==="start_quiz"||data.type==="start_quiz"||data.type==="quiz_started"){stopAllPolling();return;}
          if(data.action==="end_quiz"||data.type==="end_quiz"||data.action==="end_session"||data.type==="end_session"||data.type==="session_ended"||data.type==="quiz_ended"){
            stopAllPolling();
            isFinalRef.current = true;
            deadlineRef.current = null;
            finalSequenceStartedRef.current = false;
            setFinalRevealStep(0);
            setPhaseGuarded("final");
            setQuizEnded(false);
            axios.get(apiUrl(`api/session/${sessionCode}/participants/`)).then(pr=>{
              setFinalResults((pr.data||[]).slice().sort((a,b)=>b.score-a.score));
            }).catch(()=>{});
            return;
          }
          const text=(data.text||data.message||"").trim(); if(!text) return;
          setChatMessages(prev=>[...prev.slice(-19),{id:Date.now(),username:data.username||"Host",message:text,timestamp:new Date().toLocaleTimeString()}]);
          addToWordCloud(text);
        } catch {}
      };
    } catch {}

    const onStorage = (e) => {
      try {
        if (
          (e.key === "session_ended_code" && String(e.newValue || "").trim().toUpperCase() === normCode) ||
          (e.key === `session_ended_${normCode}` && e.newValue === "true") ||
          (e.key === `active_ended_${sessionCode}` && e.newValue === "true")
        ) {
          stopAllPolling();
          isFinalRef.current = true;
          deadlineRef.current = null;
          finalSequenceStartedRef.current = false;
          setFinalRevealStep(0);
          setPhaseGuarded("final");
          setQuizEnded(false);
          axios.get(apiUrl(`api/session/${sessionCode}/participants/`)).then(pr=>{
            setFinalResults((pr.data||[]).slice().sort((a,b)=>b.score-a.score));
          }).catch(()=>{});
        }
      } catch {}
    };
    window.addEventListener("storage", onStorage);

    return()=>{try{bc?.close();}catch{} window.removeEventListener("storage", onStorage);};
  },[sessionCode]);

  /* ─── MAIN WS + POLLING EFFECT ──────────────────────────────────
     FIX: React StrictMode mounts→unmounts→remounts in dev.
     The first unmount sets closed=true; the second mount must be
     able to reconnect.  Key changes:
       1. Reset isConnectingRef at the top of every mount.
       2. Delay initial connect by 80 ms so StrictMode's first-mount
          cleanup finishes before the second mount connects.
       3. Guard ws.onopen — close the socket if already unmounted.
       4. Safer onclose reconnect: guard with !closed check in timeout.
       5. Cleanup clears the timer, resets the lock, nulls the ref.
  ─────────────────────────────────────────────────────────────────── */
  useEffect(()=>{
    const fetchFinalResults=async()=>{try{const[sr,pr]=await Promise.all([axios.get(apiUrl(`api/session/${sessionCode}/`)),axios.get(apiUrl(`api/session/${sessionCode}/participants/`))]);setSession(sr.data);setFinalResults(pr.data.slice().sort((a,b)=>b.score-a.score));}catch{}};
    const fetchSessionStatus=async()=>{
      if(isStoredEnded()){
        stopAllPolling();
        isFinalRef.current=true;
        setPhaseGuarded("final");
        fetchFinalResults();
        return;
      }
      if(pollingStoppedRef.current)return;
      try{
        const r=await axios.get(apiUrl(`api/session/${sessionCode}/`));
        setSession(r.data);
        if(r.data?.finished || r.data?.ended || r.data?.state==="ended" || r.data?.status==="ended"){
          stopAllPolling();
          isFinalRef.current=true;
          setFinalRevealStep(3);
          setPhaseGuarded("final");
          fetchFinalResults();
          return;
        }
        if(r.data?.state==="starting" && r.data?.game_start){
          const gs = r.data.game_start;
          setGameStartInfo(prev => (prev?.started_at_ms && gs.started_at_ms && prev.started_at_ms === gs.started_at_ms ? prev : gs));
          setPhaseGuarded("starting");
        }
        if(r.data.started){stopAllPolling();fetchParticipants();fetchLeaderboard();}
      }catch{}
    };

    let closed = false;
    isConnectingRef.current = false; // ← reset so remount can connect

    const connect = () => {
      if (closed || isConnectingRef.current) return;
      isConnectingRef.current = true;
      const ws = new WebSocket(wsUrl(`ws/quiz/${sessionCode}/`));

      ws.onopen = () => {
        if (closed) { try { ws.close(1000, "stale"); } catch {} return; } // ← guard stale open
        isConnectingRef.current = false;
        try { ws.send(JSON.stringify({ action: "get_state" })); } catch {}
      };

      ws.onmessage=(ev)=>{
        let data=null; try{data=JSON.parse(ev.data);}catch{return;} if(!data||isFinalRef.current) return;
        if(data.action==="start_quiz"||data.type==="start_quiz"||data.type==="quiz_started"){stopAllPolling();fetchParticipants();fetchLeaderboard();return;}
        if(data.type==="game_start" || ((data.type==="current_state" || data.type==="sync_state") && data.status==="starting")){
          setGameStartInfo(prev => (prev?.started_at_ms && data.started_at_ms && prev.started_at_ms === data.started_at_ms ? prev : data));
          setPhaseGuarded("starting");
          stopAllPolling();
          return;
        }
        if(data.type==="lobby_update"){setParticipants(prev=>mergeParticipants(prev,data.participants||[]));setQuizEnded(false);}
        else if(data.type==="participant_join"&&data.participant){setParticipants(prev=>upsertParticipant(prev,data.participant));}
        else if(data.type==="participant_leave"){setParticipants(prev=>removeParticipant(prev,data.username));}
        else if(data.type==="avatar_update"){setParticipants(prev=>updateParticipantAvatar(prev,data.username,data.avatar_id));setLeaderboard(prev=>updateParticipantAvatar(prev,data.username,data.avatar_id));setFinalResults(prev=>updateParticipantAvatar(prev,data.username,data.avatar_id));setProfileRerenderTick(v=>v+1);}
        else if (data.type === "avatar_image_url") {
           setParticipants(prev => updateParticipantAvatarUrl(prev, data.username, data.image_url));
           setLeaderboard(prev => updateParticipantAvatarUrl(prev, data.username, data.image_url));
           setFinalResults(prev => updateParticipantAvatarUrl(prev, data.username, data.image_url));
           setProfileRerenderTick(v => v + 1);
        }
        else if(data.type==="score_update"){setParticipants(prev=>updateParticipantScore(prev,data));setLeaderboard(prev=>updateParticipantScore(prev,data).slice().sort((a,b)=>b.score-a.score));}
        else if(data.type==="question" || ((data.type==="current_state" || data.type==="sync_state") && data.status==="question" && data.question)){
          setCurrentQuestion(data.question);
          try{setShuffledChoices(shuffleChoicesForUser(data.question));}catch{}
          setCounts({});setLeaderboard([]);setPhaseGuarded("question");setQuizEnded(false);
          setVotedChoiceId(null);
          const t=Number(data.expires_in)||Number(data.question?.time_limit)||20;
          totalTimeRef.current=t; setTotalTime(t); setTimeLeft(t);
          deadlineRef.current=Date.now()+t*1000;
        }
        else if((data.type==="current_state" || data.type==="sync_state") && data.status==="ended"){
          isFinalRef.current=true;
          deadlineRef.current=null;
          stopAllPolling();
          finalSequenceStartedRef.current=false;setFinalRevealStep(3);setPhaseGuarded("final");setQuizEnded(false);fetchFinalResults();
          try{ws.close(1000,"final");}catch{}
        }
        else if(data.type==="graph_update"){setCounts(data.counts||{});}
        else if(data.type==="question_closed"){
          setCounts(data.counts||{});setTimeLeft(0);deadlineRef.current=null;setPhaseGuarded("correct");
          fetchLeaderboard();setTimeout(fetchLeaderboard,450);
        }
        else if(data.type==="correct_revealed"||((data.type==="current_state" || data.type==="sync_state")&&(data.status==="answer_reveal"||data.status==="closed"))){
          if(phaseRef.current !== "lobby"){
            if(data.question) setCurrentQuestion(data.question);
            setTimeLeft(0);deadlineRef.current=null;
            setPhaseGuarded("correct");if(data.counts) setCounts(data.counts);
            fetchLeaderboard();setTimeout(fetchLeaderboard,450);
          }
        }
        else if(data.type==="leaderboard_shown"||((data.type==="current_state" || data.type==="sync_state")&&data.status==="leaderboard")){
          if(data.question) setCurrentQuestion(data.question);
          if(data.counts) setCounts(data.counts);
          setTimeLeft(0);deadlineRef.current=null;
          setPhaseGuarded("leaderboard");
          fetchLeaderboard();
        }
        else if(
          data.type==="quiz_ended"||
          data.type==="session_ended"||
          data.type==="session_finished"||
          data.type==="end_session"||
          data.type==="end_quiz"||
          data.action==="end_session"||
          data.action==="end_quiz"||
          (data.type==="host_update"&&(data.status==="session_ended"||data.status==="quiz_ended"||data.status==="ended"))
        ){
          isFinalRef.current=true;
          deadlineRef.current=null;
          stopAllPolling();
          finalSequenceStartedRef.current=false;setFinalRevealStep(0);setPhaseGuarded("final");setQuizEnded(false);fetchFinalResults();
          try{ws.close(1000,"final");}catch{}
        }
        else if(data.type==="emoji_reaction"){setEmojiReactions(p=>[...p.slice(-24),{id:Date.now()+Math.random(),emoji:data.emoji,username:data.username,timestamp:Date.now()}]);}
        else if(data.type==="theme_update"&&data.theme){setThemePayload(data.theme);}
        else if(data.type==="question_image_update"){
          setCurrentQuestion(prev=>prev&&(!data.question_id||prev.id===data.question_id)?{...prev,image:data.image}:prev);
        }
        else if(data.type==="chat_message"||(data.username&&(data.text||data.message))){
          const txt=(data.text||data.message||"");
          setChatMessages(p=>[...p.slice(-19),{id:Date.now(),username:data.username||"Host",message:txt,timestamp:new Date().toLocaleTimeString()}]);
          addToWordCloud(txt);
        }
      };

      ws.onclose = () => {
        isConnectingRef.current = false;
        if (!closed && !isFinalRef.current) setTimeout(() => { if (!closed) connect(); }, 1200); // ← guard in timeout
      };

      wsRef.current = ws;
    };

    const connectTimer = setTimeout(connect, 80); // ← delay avoids StrictMode double-mount race
    fetchParticipants();
    fetchSessionStatus();
    participantsIntervalRef.current = setInterval(() => { if (wsRef.current?.readyState !== WebSocket.OPEN) fetchParticipants(); }, 6000);

    let lastSec=-1;
    const tickTimer=()=>{
      if(deadlineRef.current){
        const remaining=Math.max(0,Math.ceil((deadlineRef.current-Date.now())/1000));
        if(remaining!==lastSec){lastSec=remaining;setTimeLeft(remaining);if(remaining<=0){deadlineRef.current=null;fetchLeaderboard();}}
      }
      timerRAFRef.current=requestAnimationFrame(tickTimer);
    };
    timerRAFRef.current=requestAnimationFrame(tickTimer);
    sessionStatusIntervalRef.current=setInterval(() => { if (wsRef.current?.readyState !== WebSocket.OPEN) fetchSessionStatus(); }, 6000);

    return () => {
      closed = true;
      clearTimeout(connectTimer);                          // ← cancel pending connect
      if (countdownRetryRef.current) { clearTimeout(countdownRetryRef.current); countdownRetryRef.current = null; }
      stopAllPolling();
      isConnectingRef.current = false;                     // ← reset lock
      if (timerRAFRef.current) { cancelAnimationFrame(timerRAFRef.current); timerRAFRef.current=null; }
      try {
        const ws = wsRef.current;
        if (ws?.readyState === WebSocket.OPEN) {
          ws.close(1000, "leaving");
        } else if (ws?.readyState === WebSocket.CONNECTING) {
          ws.onopen = () => ws.close(1000, "leaving");
          ws.onclose = null;
        }
      } catch {}
      wsRef.current = null;                                // ← clear ref
    };
  },[sessionCode]);

  const handleVote = (choiceId) => {
    if (votedChoiceId !== null) return;
    setVotedChoiceId(choiceId);
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type:"vote", choice_id:choiceId }));
      }
    } catch {}
  };

  const effectiveTotalTime = totalTime || totalTimeRef.current || 20;
  const timerPct   = effectiveTotalTime > 0 ? Math.min(100,(timeLeft/effectiveTotalTime)*100) : 0;
  const effectiveLeaderboard = leaderboard.length > 0
    ? leaderboard
    : participants.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
  const timerColor = timerPct > 50 ? TEAL : timerPct > 25 ? "#fbbf24" : "#f05060";
  const timerGlow  = timerPct > 50 ? "rgba(0,212,184,0.5)" : timerPct > 25 ? GOLD_GLOW : "rgba(240,80,96,0.5)";
  const isUrgent   = timeLeft <= 5 && timeLeft > 0;

const renderFinalPodium = () => {
  const safeList = finalResults.length > 0
    ? finalResults
    : (participants.length > 0 ? [...participants].sort((a, b) => (b.score || 0) - (a.score || 0)) : []);

  return (
    <FinalStandingsShowcase
      participants={safeList}
      getAvatarSrc={(player) => {
        const pd = getUserProfileData(player?.username, player?.avatar_id, player?.avatar_url || null);
        return pd?.src || null;
      }}
      onJoinAnother={() => navigate("/join")}
      onGoHome={() => navigate("/")}
      revealStep={finalRevealStep}
    />
  );
};

  if (phase === "final") return (
    <div className="aud-final-page" style={{ minHeight:"100vh", ...getThemeBackgroundStyle(activeBgTheme, "page"), fontFamily:"'DM Sans',sans-serif", position:"relative", overflowX:"hidden" }}>
      <style>{GLOBAL_STYLES}</style>
      <FlyingEmojiContainer emojis={emojiReactions} onEmojiComplete={(id)=>setEmojiReactions(p=>p.filter(e=>e.id!==id))} />
      {renderFinalPodium()}
    </div>
  );

  if (phase === "starting" && gameStartInfo) {
    const syncAfterCountdown = (attempt = 0) => {
      if (countdownRetryRef.current) {
        clearTimeout(countdownRetryRef.current);
        countdownRetryRef.current = null;
      }
      if (phaseRef.current !== "starting") return;
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        try { wsRef.current.send(JSON.stringify({ action: "get_state" })); } catch {}
      }
      axios.get(apiUrl(`api/session/${sessionCode}/`)).then((r) => {
        if (phaseRef.current !== "starting") return;
        if (r.data?.state === "starting" && attempt < 12) {
          countdownRetryRef.current = setTimeout(() => syncAfterCountdown(attempt + 1), 250);
        } else if (r.data?.state === "question" && wsRef.current?.readyState === WebSocket.OPEN) {
          try { wsRef.current.send(JSON.stringify({ action: "get_state" })); } catch {}
        }
      }).catch(() => {});
    };

    return (
      <GameStartCountdown
        gameStart={gameStartInfo}
        subtitle="Get ready — Question 1 starts automatically!"
        theme={activeBgTheme}
        onComplete={() => syncAfterCountdown(0)}
      />
    );
  }

  return (
    <div className="aud-page" data-testid="audience-display-root" data-theme-id={activeBgTheme.id} style={{ height: "100vh", maxHeight: "100vh", overflow: "hidden", display: "flex", flexDirection: "column", boxSizing: "border-box", ...getThemeBackgroundStyle(activeBgTheme, "lobby"), fontFamily:"'DM Sans',sans-serif", position:"relative" }}>
      <style>{GLOBAL_STYLES}</style>
      {getThemeOverlayStyle(activeBgTheme) && (
        <div aria-hidden="true" style={getThemeOverlayStyle(activeBgTheme)} />
      )}
      <StarField count={70} />
      <FloatingOrbs count={14} />

      {/* Top Navbar removed per user direction */}

      {/* Main Content Body */}
      <div className="aud-layout" style={{ height: "100vh", maxHeight: "100vh", display: "flex", flexDirection: "row", padding: phase === "lobby" ? "14px 18px" : "20px 32px", gap: phase === "lobby" ? 16 : 0, zIndex: 2, overflow: "hidden", boxSizing: "border-box" }}>
        {/* Left Arcade Onboarding Station (shown in lobby before broadcast starts) */}
        {phase === "lobby" && (
          <div className="aud-sidebar" style={{
            width: 290,
            height: "100%",
            maxHeight: "100%",
            flexShrink: 0,
            background: "rgba(255, 255, 255, 0.92)",
            backdropFilter: "blur(12px)",
            border: "1.5px solid #E2E8F0",
            borderRadius: 24,
            padding: "16px 14px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 12,
            boxShadow: "0 12px 36px rgba(1, 148, 180, 0.08), 0 2px 8px rgba(15, 23, 42, 0.04)",
            boxSizing: "border-box",
            overflow: "hidden"
          }}>
            <div className="aud-sidebar-qr"><QRPanel sessionCode={sessionCode} /></div>

            <div style={{ flex: 1 }} />
          </div>
        )}

        {/* Right Stage (Arena / Question / Reveal) */}
        <div className="aud-main" style={{ flex: 1, height: "100%", maxHeight: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "4px 8px", zIndex: 2, overflow: "hidden", minWidth: 0, boxSizing: "border-box" }}>
          {/* LOBBY: Playful Concentric Live Radar Arena */}
          {phase === "lobby" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
              {/* Header Stage */}
              <div style={{ textAlign: "center", marginBottom: 12, animation: "fadeUp 0.5s ease both", flexShrink: 0 }}>
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#E6F7FA",
                  border: "1.5px solid #0194B4",
                  borderRadius: 99,
                  padding: "6px 18px",
                  marginBottom: 6,
                  boxShadow: "0 2px 10px rgba(1, 148, 180, 0.14)"
                }}>
                  <Gamepad2 size={14} color="#0194B4" />
                  <span style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#172B3A", fontFamily: "'DM Mono',monospace", fontWeight: 800 }}>
                    LIVE RADAR ARENA
                  </span>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                </div>
                <h1 style={{ fontSize: "clamp(26px, 3.6vw, 42px)", margin: "0 0 4px", fontFamily: "'DM Sans',sans-serif", fontWeight: 900, letterSpacing: "-0.02em", color: activeBgTheme.headingColor }}>
                  <span style={{ color: activeBgTheme.headingColor }}>Waiting for Players</span>
                </h1>
                <p style={{ color: activeBgTheme.subtextColor, fontFamily: "'DM Sans',sans-serif", fontSize: 14, margin: 0, letterSpacing: 0.2 }}>
                  Scan the QR code or enter Game PIN <strong style={{ color: "#172B3A", background: "#FFF6D9", padding: "3px 12px", borderRadius: 8, border: "1.5px solid #F4BE38", fontFamily: "'DM Mono',monospace", fontWeight: 900 }}>{sessionCode}</strong> to join
                </p>
              </div>

              {/* Ocean Teal x Gold Concentric Radar Arena */}
              <div
                className="aud-radar-stage"
                style={{
                  flex: 1,
                  height: "100%",
                  minHeight: 0,
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  width: "100%",
                  background: "radial-gradient(circle at center, rgba(1, 148, 180, 0.08) 0%, rgba(244, 190, 56, 0.04) 45%, rgba(255, 255, 255, 0) 70%)",
                  borderRadius: 24,
                }}
              >
                {/* 5 Ocean Teal & Gold Concentric Rings */}
                {[
                  { r: 60,  border: "rgba(1, 148, 180, 0.70)", glow: "rgba(1, 148, 180, 0.24)" },
                  { r: 115, border: "rgba(244, 190, 56, 0.65)", glow: "rgba(244, 190, 56, 0.22)" },
                  { r: 170, border: "rgba(1, 148, 180, 0.50)", glow: "rgba(1, 148, 180, 0.16)" },
                  { r: 225, border: "rgba(244, 190, 56, 0.45)", glow: "rgba(244, 190, 56, 0.14)" },
                  { r: 275, border: "rgba(1, 115, 141, 0.35)", glow: "rgba(1, 115, 141, 0.12)" },
                ].map((cfg) => (
                  <div
                    key={cfg.r}
                    data-testid="radar-ring"
                    style={{
                      position: "absolute",
                      width: cfg.r * 2,
                      height: cfg.r * 2,
                      borderRadius: "50%",
                      border: `2px solid ${cfg.border}`,
                      boxShadow: `0 0 16px ${cfg.glow}`,
                      top: "50%",
                      left: "50%",
                      transform: "translate(-50%, -50%)",
                      pointerEvents: "none",
                    }}
                  />
                ))}

                {/* Full Circular Radar Sweep Cone */}
                <div
                  data-testid="radar-sweep-cone"
                  style={{
                    position: "absolute",
                    width: 550,
                    height: 550,
                    borderRadius: "50%",
                    top: "50%",
                    left: "50%",
                    transform: "translate(-50%, -50%)",
                    background: "conic-gradient(from 0deg, rgba(1, 148, 180, 0.22) 0deg, rgba(244, 190, 56, 0.08) 42deg, transparent 62deg)",
                    animation: "radarSweep 5s linear infinite",
                    pointerEvents: "none",
                    zIndex: 4,
                  }}
                />

                {/* Radar Sweep Leading Scanline Beam Needle */}
                <div
                  data-testid="radar-sweep-line"
                  style={{
                    position: "absolute",
                    width: 275,
                    height: 2.5,
                    background: "linear-gradient(to right, rgba(1, 148, 180, 0.25), #0194B4)",
                    boxShadow: "0 0 10px rgba(1, 148, 180, 0.75), 0 0 20px rgba(1, 148, 180, 0.45)",
                    top: "50%",
                    left: "50%",
                    transformOrigin: "left center",
                    animation: "radarSweepLine 5s linear infinite",
                    pointerEvents: "none",
                    zIndex: 5,
                  }}
                />

                {/* Center LIVE Beacon with Pulsing Halo */}
                <div
                  style={{
                    position: "absolute",
                    width: 78,
                    height: 78,
                    borderRadius: "50%",
                    border: "2px solid rgba(1, 148, 180, 0.55)",
                    boxShadow: "0 0 24px rgba(1, 148, 180, 0.35)",
                    top: "50%",
                    left: "50%",
                    transform: "translate(-50%, -50%)",
                    animation: "orbPulseRing 2.4s ease-in-out infinite",
                    pointerEvents: "none",
                    zIndex: 9
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    transform: "translate(-50%, -50%)",
                    width: 60,
                    height: 60,
                    borderRadius: "50%",
                    background: "radial-gradient(circle at 35% 30%, #FFF6D9 0%, #F4BE38 45%, #D99D12 100%)",
                    border: "3.5px solid #ffffff",
                    boxShadow: "0 0 32px rgba(244, 190, 56, 0.75), 0 4px 16px rgba(1, 148, 180, 0.22)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 10,
                    animation: "orbPulse 3s ease-in-out infinite",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 1 }}>
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px #10b981" }} />
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="#172B3A">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  </div>
                  <span style={{ color: "#172B3A", fontSize: 9.5, fontFamily: "'DM Mono',monospace", fontWeight: 900, letterSpacing: 1.5 }}>LIVE</span>
                </div>

                {/* PLAYFUL FLOATING AVATARS */}
                {(() => {
                  const PAGE_SIZE = 28;
                  const paged = participants.slice(lobbyPage * PAGE_SIZE, (lobbyPage + 1) * PAGE_SIZE);
                  return paged.map((p, idx) => {
                    const globalIdx = lobbyPage * PAGE_SIZE + idx;
                    const safeName = String(p?.username || p?.name || `Player ${idx + 1}`);
                    const pos = deterministicPosition(safeName, sessionCode, globalIdx, participants.length);
                    const pd  = getUserProfileData(safeName, p.avatar_id, p.avatar_url || null);

                    let floatSeed = 0;
                    for (let i = 0; i < safeName.length; i++)
                      floatSeed = (floatSeed * 31 + safeName.charCodeAt(i)) >>> 0;
                    const floatDur   = (2.8 + (floatSeed % 1000) / 400).toFixed(2);
                    const floatDelay = (-((floatSeed % 3000) / 1000)).toFixed(2);
                    const entryDelay = (idx * 0.055).toFixed(2);

                    const totalAttended = Number(p.total_attended ?? 0);
                    const correctCount = Number(p.correct_count ?? 0);
                    const accuracy = totalAttended > 0 ? Math.round((correctCount / totalAttended) * 100) : 0;
                    const hasAttended = totalAttended > 0;

                    return (
                      <div
                        key={p.id || safeName || idx}
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
                          zIndex: 6,
                          pointerEvents: "none",
                        }}
                      >
                        <div
                          style={{
                            animation: `playfulAvatarFloat ${floatDur}s ${floatDelay}s ease-in-out infinite`,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 5,
                            position: "relative",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: 4,
                              animation: `lobbyAvatarIn 0.55s ${entryDelay}s cubic-bezier(0.34,1.56,0.64,1) both`,
                              position: "relative",
                            }}
                          >
{/* Clean avatar marker without redundant outer blip rings */}

                            {/* Avatar Circle */}
                            <div
                              style={{
                                width: 62,
                                height: 62,
                                borderRadius: "50%",
                                padding: 3,
                                background: hasAttended
                                  ? `conic-gradient(#10b981 ${accuracy}%, rgba(253,224,71,0.4) ${accuracy}%)`
                                  : "linear-gradient(135deg, #F4BE38 0%, #facc15 100%)",
                                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.12), 0 0 0 2px #0194B4",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                position: "relative",
                                zIndex: 2,
                              }}
                            >
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  borderRadius: "50%",
                                  background: "#ffffff",
                                }}
                              >
                                <LiveAvatar
                                  key={profileRerenderTick}
                                  src={pd.src}
                                  alt={safeName}
                                  size={62}
                                  mood="auto"
                                  seed={safeName}
                                  interactive={false}
                                />
                              </div>
                            </div>

                            {/* Player Name */}
                            <div
                              style={{
                                color: "#172B3A",
                                fontSize: 12,
                                fontFamily: "'DM Sans',sans-serif",
                                fontWeight: 800,
                                maxWidth: 110,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                textAlign: "center",
                                background: "#ffffff",
                                borderRadius: 8,
                                padding: "3px 12px",
                                border: "2px solid #0194B4",
                                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.08)",
                                position: "relative",
                                zIndex: 3,
                              }}
                            >
                              {safeName}
                            </div>

                            {/* Stat / Status Chip (only shown after answering questions, no READY badge in radar) */}
                            {hasAttended && (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: 5,
                                  fontSize: 9.5,
                                  fontFamily: "'DM Mono', monospace, sans-serif",
                                  fontWeight: 900,
                                  color: "#065f46",
                                  background: "rgba(16,185,129,0.15)",
                                  border: "1.5px solid #10b981",
                                  borderRadius: 99,
                                  padding: "2px 9px",
                                  boxShadow: "0 1px 6px rgba(15,23,42,0.05)",
                                  whiteSpace: "nowrap",
                                  letterSpacing: 0.5,
                                  position: "relative",
                                  zIndex: 3,
                                }}
                              >
                                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 6px rgba(22,163,74,0.6)" }} />
                                <span>{correctCount}/{totalAttended} ({accuracy}%)</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}

{/* Clean radar arena without floating banner blocking the sweep */}

                {/* Pagination dots if > 28 players */}
                {participants.length > 28 && (
                  <div style={{ position: "absolute", bottom: 12, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 6, zIndex: 20 }}>
                    {Array.from({ length: Math.ceil(participants.length / 28) }).map((_, i) => (
                      <div key={i} style={{ width: i === lobbyPage ? 18 : 6, height: 6, borderRadius: 99, background: i === lobbyPage ? "#172B3A" : "#0194B4", transition: "all 0.3s ease" }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Viewer Live Ticker Stage */}
              <div className="aud-ticker" style={{ textAlign: "center", marginTop: 12, animation: "fadeUp 0.6s ease both", flexShrink: 0 }}>
                <div
                  className="aud-ticker-pill"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    background: "rgba(255, 255, 255, 0.95)",
                    backdropFilter: "blur(8px)",
                    border: "1.5px solid #0194B4",
                    borderRadius: 99,
                    padding: "8px 24px",
                    boxShadow: "0 4px 16px rgba(1, 148, 180, 0.12)",
                    animation: "tickerFloat 3.5s ease-in-out infinite",
                    maxWidth: "100%",
                    boxSizing: "border-box"
                  }}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-500"></span>
                  </span>
                  <span style={{ fontSize: 12, color: "#172B3A", fontFamily: "'DM Sans',sans-serif", fontWeight: 800 }}>
                    {participants.length === 0
                      ? "Grab your phone and scan the QR code to join the game!"
                      : participants.length === 1
                      ? `${participants[0]?.username || "1 player"} is ready in the arena! Waiting for more challengers...`
                      : `${participants.length} challengers ready in the arena! Presenter will start the quiz soon...`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* QUESTION: Centered Keynote Game Stage */}
          {phase === "question" && currentQuestion && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20, animation: "fadeUp 0.4s ease both", maxWidth: 1040, width: "100%", margin: "0 auto", padding: "10px 0" }}>
              {/* Top Bar Header */}
              <div className="aud-q-topbar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexShrink: 0, width: "100%" }}>
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  background: "linear-gradient(135deg, #E6F7FA 0%, #F4BE38 100%)",
                  border: "2px solid #0194B4",
                  borderRadius: 99,
                  padding: "7px 18px",
                  boxShadow: "0 2px 8px rgba(253, 224, 71, 0.3)"
                }}>
                  <Target size={14} color="#0194B4" />
                  <span style={{ color: "#172B3A", fontSize: 11, fontFamily: "'DM Mono',monospace", fontWeight: 900, letterSpacing: 2 }}>
                    LIVE QUESTION
                  </span>
                </div>

                {/* Integrated Countdown Clock */}
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 12,
                  background: isUrgent ? "#fff1f2" : "#ffffff",
                  border: `2px solid ${isUrgent ? "#F4BE38" : "#0194B4"}`,
                  borderRadius: 99,
                  padding: "6px 20px",
                  boxShadow: isUrgent ? "0 4px 14px rgba(244, 63, 94, 0.25)" : "0 2px 10px rgba(1, 148, 180, 0.15)",
                  animation: isUrgent ? "timerPulse 0.8s ease infinite" : "none"
                }}>
                  <Clock size={15} color="#0194B4" />
                  <span style={{ fontSize: 17, fontFamily: "'DM Mono',monospace", fontWeight: 900, color: isUrgent ? "#DC2626" : "#172B3A" }}>
                    {timeLeft}s
                  </span>
                  <div style={{ width: 80, height: 6, background: "#f1f5f9", borderRadius: 99, overflow: "hidden", border: "1px solid #e2e8f0" }}>
                    <div style={{ height: "100%", width: `${timerPct}%`, background: isUrgent ? "#DC2626" : "#facc15", borderRadius: 99, transition: "width 0.25s linear" }} />
                  </div>
                </div>
              </div>

              {/* Question Hero Card */}
              <div
                className="aud-hero-card"
                style={{
                  background: "#ffffff",
                  borderRadius: 24,
                  padding: "36px 42px",
                  textAlign: "center",
                  flexShrink: 0,
                  border: "2px solid #e2e8f0",
                  boxShadow: "0 10px 32px -4px rgba(15, 23, 42, 0.06)",
                  position: "relative",
                  overflow: "hidden",
                  width: "100%",
                  boxSizing: "border-box"
                }}
              >
                <div style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 10.5,
                  letterSpacing: 2,
                  textTransform: "uppercase",
                  color: "#01738D",
                  fontFamily: "'DM Mono',monospace",
                  fontWeight: 900,
                  background: "#E6F7FA",
                  border: "1.5px solid #0194B4",
                  borderRadius: 99,
                  padding: "4px 14px",
                  marginBottom: 14
                }}>
                  <Target size={13} color="#0194B4" /> <span>SELECT YOUR ANSWER</span>
                </div>
                {!isDefaultQuestionImage(currentQuestion.image) && (
                  <div style={{ marginBottom: 18, display: "flex", justifyContent: "center" }}>
                    <img
                      data-testid="live-question-image"
                      src={resolveQuestionImageSrc(currentQuestion.image)}
                      alt="Question visual"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        if (e.currentTarget.parentElement) {
                          e.currentTarget.parentElement.style.display = "none";
                        }
                      }}
                      style={{
                        maxWidth: "100%",
                        maxHeight: 190,
                        borderRadius: 14,
                        objectFit: "contain",
                        border: "1px solid rgba(1, 148, 180, 0.18)",
                        boxShadow: "0 6px 18px rgba(15, 23, 42, 0.08)",
                      }}
                    />
                  </div>
                )}
                <h2
                  style={{
                    color: "#172B3A",
                    fontSize: "clamp(24px, 3.4vw, 36px)",
                    lineHeight: 1.35,
                    margin: 0,
                    fontFamily: "'DM Sans', sans-serif",
                    fontWeight: 900,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {currentQuestion.text}
                </h2>
              </div>

              {/* Substantial Choice Cards */}
              <VoteChoiceButtons choices={currentQuestion.choices} shuffledChoices={shuffledChoices} onVote={handleVote} votedChoiceId={votedChoiceId} counts={counts} />
            </div>
          )}

          {/* CORRECT: Centered Keynote Stage */}
          {phase === "correct" && currentQuestion && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", animation: "fadeUp 0.4s ease both", maxWidth: 1040, width: "100%", margin: "0 auto", padding: "10px 0" }}>
              <AnswerRevealPanel currentQuestion={currentQuestion} shuffledChoices={shuffledChoices} counts={counts} />
            </div>
          )}

          {/* LEADERBOARD: Round Standings Stage */}
          {phase === "leaderboard" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16, animation: "fadeUp 0.4s ease both", maxWidth: 880, width: "100%", margin: "0 auto", padding: "10px 0" }}>
              {effectiveLeaderboard.length > 0 ? (
                <QuestionLeaderboard
                  leaderboard={effectiveLeaderboard}
                  profileRerenderTick={profileRerenderTick}
                  getUserProfileData={getUserProfileData}
                />
              ) : (
                <div className="glass" style={{ padding: "32px", textAlign: "center" }}>
                  <p style={{ color: "#64748b", fontFamily: "'DM Sans',sans-serif", margin: 0, fontSize: 14, fontWeight: 600 }}>Loading leaderboard...</p>
                </div>
              )}
            </div>
          )}

          {/* FALLBACK */}
          {!["lobby","question","correct","leaderboard","final"].includes(phase) && (
            <div style={{ flex:1, animation:"fadeUp 0.4s ease both" }}>
              <div className="glass" style={{ padding:"32px", textAlign:"center", marginBottom:16 }}>
                <p style={{ color:"#64748b", fontFamily:"'DM Sans',sans-serif", margin:0, fontSize:14, fontWeight:600 }}>Waiting for the next question...</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <FlyingEmojiContainer emojis={emojiReactions} onEmojiComplete={(id)=>setEmojiReactions(p=>p.filter(e=>e.id!==id))} />
    </div> 
  );
}

import React from "react";

export const JOIN_PAGE_BG =
  "radial-gradient(circle at 14% 18%, rgba(1, 148, 180, 0.12) 0%, transparent 46%), radial-gradient(circle at 86% 16%, rgba(244, 190, 56, 0.16) 0%, transparent 44%), linear-gradient(155deg, #F8FAFC 0%, #E6F7FA 55%, #FFF8E6 100%)";

const AURORA_ORBS = [
  { top: "-10%", left: "-6%", size: 420, color: "rgba(1, 148, 180, 0.16)", tx: "28px", ty: "22px", dur: "14s", delay: "0s" },
  { top: "55%", right: "-8%", size: 460, color: "rgba(244, 190, 56, 0.18)", tx: "-26px", ty: "-20px", dur: "16s", delay: "-5s" },
  { bottom: "-14%", left: "24%", size: 360, color: "rgba(6, 182, 212, 0.12)", tx: "18px", ty: "-24px", dur: "18s", delay: "-9s" },
];

const FLOATING_GLYPHS = [
  { glyph: "▲", top: "14%", left: "11%", size: 18, color: "rgba(1, 148, 180, 0.35)", tx: "12px", ty: "-18px", rot: "18deg", dur: "7.2s", delay: "0s" },
  { glyph: "◆", top: "20%", right: "12%", size: 19, color: "rgba(244, 190, 56, 0.55)", tx: "-14px", ty: "14px", rot: "-22deg", dur: "8.4s", delay: "-2s" },
  { glyph: "●", bottom: "22%", left: "14%", size: 15, color: "rgba(16, 185, 129, 0.34)", tx: "10px", ty: "16px", rot: "12deg", dur: "6.8s", delay: "-1s" },
  { glyph: "■", bottom: "18%", right: "15%", size: 16, color: "rgba(1, 115, 141, 0.32)", tx: "-12px", ty: "-15px", rot: "-16deg", dur: "7.8s", delay: "-3.5s" },
  { glyph: "✦", top: "48%", left: "7%", size: 16, color: "rgba(244, 190, 56, 0.50)", tx: "8px", ty: "-12px", rot: "25deg", dur: "6.4s", delay: "-2.4s" },
  { glyph: "✦", top: "44%", right: "8%", size: 14, color: "rgba(1, 148, 180, 0.38)", tx: "-10px", ty: "10px", rot: "-24deg", dur: "7.6s", delay: "-4s" },
];

const GLOW_PARTICLES = [
  { top: "10%", left: "26%", size: 7, color: "#0194B4", tx: "10px", ty: "-14px", dur: "6.5s", delay: "0s" },
  { top: "16%", right: "28%", size: 8, color: "#F4BE38", tx: "-12px", ty: "12px", dur: "7.4s", delay: "-1.5s" },
  { top: "74%", left: "22%", size: 6, color: "#06b6d4", tx: "12px", ty: "10px", dur: "8.2s", delay: "-2.8s" },
  { top: "78%", right: "24%", size: 7, color: "#F4BE38", tx: "-10px", ty: "-12px", dur: "6.9s", delay: "-0.8s" },
  { top: "36%", left: "18%", size: 5, color: "#10b981", tx: "8px", ty: "-10px", dur: "7.1s", delay: "-3.2s" },
  { top: "62%", right: "19%", size: 6, color: "#0194B4", tx: "-8px", ty: "12px", dur: "8.6s", delay: "-2.1s" },
];

const BACKDROP_STYLES = `
  @keyframes joinAuroraDrift {
    0%, 100% { transform: translate(0px, 0px) scale(1); }
    50% { transform: translate(var(--tx, 20px), var(--ty, -16px)) scale(1.08); }
  }
  @keyframes joinGridBreath {
    0%, 100% { opacity: 0.45; }
    50% { opacity: 0.78; }
  }
  @keyframes joinPulseRing {
    0% { transform: translate(-50%, -50%) scale(0.45); opacity: 0.52; }
    60% { opacity: 0.20; }
    100% { transform: translate(-50%, -50%) scale(1.22); opacity: 0; }
  }
  @keyframes joinOrbitSpin {
    from { transform: translate(-50%, -50%) rotate(0deg); }
    to { transform: translate(-50%, -50%) rotate(360deg); }
  }
  @keyframes joinOrbitReverse {
    from { transform: translate(-50%, -50%) rotate(360deg); }
    to { transform: translate(-50%, -50%) rotate(0deg); }
  }
  @keyframes joinGlyphFloat {
    0%, 100% { transform: translate(0px, 0px) rotate(0deg) scale(0.95); opacity: 0.48; }
    50% { transform: translate(var(--tx, 10px), var(--ty, -14px)) rotate(var(--rot, 16deg)) scale(1.12); opacity: 0.88; }
  }
  @keyframes joinParticleBob {
    0%, 100% { transform: translate(0px, 0px) scale(0.9); opacity: 0.38; }
    50% { transform: translate(var(--tx, 8px), var(--ty, -10px)) scale(1.25); opacity: 0.85; }
  }
  @keyframes joinWaveSway {
    0%, 100% { transform: translateX(0px) translateY(0px); }
    50% { transform: translateX(-2.5%) translateY(4px); }
  }
  @keyframes joinCardIn {
    0% { opacity: 0; transform: translateY(14px) scale(0.98); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @media (prefers-reduced-motion: reduce) {
    .join-bg-anim {
      animation: none !important;
    }
  }
`;

/**
 * Animated ambient backdrop for attendee join / PIN screens.
 */
export default function JoinAnimatedBackdrop() {
  return (
    <>
      <style>{BACKDROP_STYLES}</style>
      <div
        data-testid="join-animated-backdrop"
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          overflow: "hidden",
        }}
      >
        {/* Subtle breathing dot-matrix grid */}
        <div
          className="join-bg-anim"
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "radial-gradient(rgba(1, 148, 180, 0.16) 1.25px, transparent 1.25px)",
            backgroundSize: "28px 28px",
            maskImage: "radial-gradient(circle at center, rgba(0, 0, 0, 0.85) 30%, transparent 86%)",
            WebkitMaskImage: "radial-gradient(circle at center, rgba(0, 0, 0, 0.85) 30%, transparent 86%)",
            animation: "joinGridBreath 7s ease-in-out infinite",
          }}
        />

        {/* Soft drifting aurora orbs */}
        {AURORA_ORBS.map((orb, idx) => (
          <div
            key={`orb-${idx}`}
            className="join-bg-anim"
            style={{
              position: "absolute",
              top: orb.top,
              bottom: orb.bottom,
              left: orb.left,
              right: orb.right,
              width: orb.size,
              height: orb.size,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${orb.color} 0%, transparent 70%)`,
              animation: `joinAuroraDrift ${orb.dur} ${orb.delay} ease-in-out infinite`,
              "--tx": orb.tx,
              "--ty": orb.ty,
            }}
          />
        ))}

        {/* Centered rotating orbital rings & expanding sonar waves behind card */}
        <div
          className="join-bg-anim"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: 580,
            height: 580,
            borderRadius: "50%",
            border: "1.5px dashed rgba(1, 148, 180, 0.20)",
            animation: "joinOrbitSpin 44s linear infinite",
          }}
        />
        <div
          className="join-bg-anim"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: 720,
            height: 720,
            borderRadius: "50%",
            border: "1.5px dashed rgba(244, 190, 56, 0.24)",
            animation: "joinOrbitReverse 58s linear infinite",
          }}
        />
        {["0s", "-2.5s"].map((delay, idx) => (
          <div
            key={`wave-${idx}`}
            className="join-bg-anim"
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              width: 660,
              height: 660,
              borderRadius: "50%",
              border: idx === 0 ? "1.5px solid rgba(1, 148, 180, 0.25)" : "1.5px solid rgba(244, 190, 56, 0.26)",
              animation: `joinPulseRing 5s ${delay} cubic-bezier(0.22, 1, 0.36, 1) infinite`,
            }}
          />
        ))}

        {/* Floating quiz motifs */}
        {FLOATING_GLYPHS.map((item, idx) => (
          <span
            key={`glyph-${idx}`}
            className="join-bg-anim"
            style={{
              position: "absolute",
              top: item.top,
              bottom: item.bottom,
              left: item.left,
              right: item.right,
              fontSize: item.size,
              color: item.color,
              fontWeight: 900,
              userSelect: "none",
              animation: `joinGlyphFloat ${item.dur} ${item.delay} ease-in-out infinite`,
              "--tx": item.tx,
              "--ty": item.ty,
              "--rot": item.rot,
            }}
          >
            {item.glyph}
          </span>
        ))}

        {/* Glowing micro-particles */}
        {GLOW_PARTICLES.map((p, idx) => (
          <span
            key={`pt-${idx}`}
            className="join-bg-anim"
            style={{
              position: "absolute",
              top: p.top,
              left: p.left,
              right: p.right,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              background: p.color,
              boxShadow: `0 0 12px ${p.color}`,
              animation: `joinParticleBob ${p.dur} ${p.delay} ease-in-out infinite`,
              "--tx": p.tx,
              "--ty": p.ty,
            }}
          />
        ))}

        {/* Flowing ocean teal & gold waves along the bottom */}
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="join-bg-anim"
          style={{
            position: "absolute",
            bottom: 0,
            left: "-3%",
            width: "106%",
            height: 180,
            maxWidth: "none",
            animation: "joinWaveSway 11s ease-in-out infinite",
          }}
        >
          <path
            d="M0,120 C320,210 640,70 980,155 C1220,215 1350,130 1440,100 L1440,240 L0,240 Z"
            fill="#0194B4"
            fillOpacity="0.10"
          />
          <path
            d="M0,165 C360,230 720,130 1100,195 C1280,225 1380,175 1440,155 L1440,240 L0,240 Z"
            fill="#F4BE38"
            fillOpacity="0.11"
          />
        </svg>
      </div>
    </>
  );
}

import React, { useEffect, useState, useRef, useMemo } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { AVATARS } from "../assets/Avatar";
import VideoLoader from "../components/VideoLoader";
import {
  mergeParticipants,
  removeParticipant,
  updateParticipantAvatar,
  upsertParticipant,
} from "../realtimeParticipants";

/* ─── QR ─────────────────────────────────────────────────────── */
function QRCode({ value, size = 120 }) {
  const url = `https://chart.googleapis.com/chart?chs=${size}x${size}&cht=qr&chl=${encodeURIComponent(value)}&choe=UTF-8`;
  return <img src={url} alt="QR" style={{ width: size, height: size, borderRadius: 12, display: "block" }} />;
}

/* ─── Particle (matches AnswerPage) ─────────────────────────── */
function Particle({ style }) {
  return <div style={{ position: "absolute", borderRadius: "50%", pointerEvents: "none", ...style }} />;
}

/* ─── Accent palette (same as AnswerPage CHOICE_CONFIG hues) ── */
const ACCENT_COLORS = [
  { bg: "#ff6b6b", glow: "rgba(255,107,107,0.45)" },
  { bg: "#48dbfb", glow: "rgba(72,219,251,0.45)" },
  { bg: "#feca57", glow: "rgba(254,202,87,0.45)" },
  { bg: "#a29bfe", glow: "rgba(162,155,254,0.45)" },
  { bg: "#ff9ff3", glow: "rgba(255,159,243,0.4)" },
  { bg: "#54a0ff", glow: "rgba(84,160,255,0.4)" },
  { bg: "#1dd1a1", glow: "rgba(29,209,161,0.4)" },
  { bg: "#ff9f43", glow: "rgba(255,159,67,0.4)" },
];

/* ─── Main component ─────────────────────────────────────────── */
export default function ParticipantBubbles({
  participants = [],
  phase = "lobby",
  sessionCode,
  renderAvatar,
}) {
  const params = useParams();
  const effectiveSessionCode = sessionCode || params?.sessionCode || "";

  const [visibleParticipants, setVisibleParticipants] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showQR, setShowQR]     = useState(false);
  const [particles, setParticles] = useState([]);

  const wsRef = useRef(null);
  const avatarVersion = localStorage.getItem("profile_version") || "0";

  /* ── Particles (identical logic to AnswerPage) ── */
  useEffect(() => {
    const colors = ["#ff6b6b","#feca57","#48dbfb","#ff9ff3","#54a0ff","#5f27cd","#00d2d3","#a29bfe"];
    setParticles(Array.from({ length: 18 }, (_, i) => ({
      id: i,
      color: colors[i % colors.length],
      size: Math.random() * 10 + 4,
      left: `${Math.random() * 100}%`,
      top:  `${Math.random() * 100}%`,
      dur:  `${Math.random() * 8 + 6}s`,
      del:  `${Math.random() * 5}s`,
      opacity: Math.random() * 0.3 + 0.06,
    })));
  }, []);

  const getAvatarSrc = (avatarId = 0, avatarUrl = null) => {
    if (avatarUrl && typeof avatarUrl === "string") return avatarUrl;
    return `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${avatarVersion}`;
  };

  /* ── Fetch ── */
  const fetchParticipants = async () => {
    if (!effectiveSessionCode) return;
    try {
      const res = await axios.get(apiUrl(`api/session/${effectiveSessionCode}/participants/`));
      const incoming = res.data || [];
      setVisibleParticipants(prev => {
        const next = mergeParticipants(prev, incoming);
        if (
          prev.length === next.length &&
          prev.every((p, i) => p.username === next[i]?.username && p.avatar_id === next[i]?.avatar_id && p.score === next[i]?.score)
        ) return prev;
        return next;
      });
    } catch (err) {
      console.log("Participant fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!effectiveSessionCode) return;
    fetchParticipants();
    const interval = setInterval(fetchParticipants, 1000);
    return () => clearInterval(interval);
  }, [effectiveSessionCode]);

  /* ── WebSocket ── */
  useEffect(() => {
    if (!effectiveSessionCode) return;
    const ws = new WebSocket(wsUrl(`ws/quiz/${effectiveSessionCode}/`));
    let socketClosedByCleanup = false;
    wsRef.current = ws;
    ws.onopen = () => {
      if (socketClosedByCleanup) {
        ws.close(1000, "Leaving page");
      }
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "lobby_update") {
          setVisibleParticipants((prev) => mergeParticipants(prev, data.participants || []));
        }
        if (data.type === "participant_join" && data.participant) {
          setVisibleParticipants((prev) => upsertParticipant(prev, data.participant));
        }
        if (data.type === "participant_leave") {
          setVisibleParticipants((prev) => removeParticipant(prev, data.username));
        }
        if (data.type === "avatar_update") {
          setVisibleParticipants((prev) => updateParticipantAvatar(prev, data.username, data.avatar_id));
        }
      } catch (err) { console.log(err); }
    };
    ws.onerror = () => {};
    ws.onclose = () => {};
    return () => {
      socketClosedByCleanup = true;
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1000, "Leaving page");
      } else if (ws.readyState === WebSocket.CONNECTING) {
        ws.onopen = () => ws.close(1000, "Leaving page");
        ws.onclose = null;
      }
      if (wsRef.current === ws) wsRef.current = null;
    };
  }, [effectiveSessionCode]);

  const joinUrl = useMemo(() =>
    `${window.location.origin}/join/details?code=${effectiveSessionCode}`,
    [effectiveSessionCode]
  );

  if (!effectiveSessionCode) return null;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#0f0c29 0%,#302b63 50%,#24243e 100%)",
      fontFamily: "'Fredoka One',cursive",
      position: "relative",
      overflow: "hidden",
      padding: "28px 20px 48px",
    }}>
      {/* ── Styles (mirrors AnswerPage) ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;600;700&display=swap');

        @keyframes particleFloat {
          0%   { transform: translateY(0) rotate(0deg);   opacity: var(--op,0.15); }
          50%  { transform: translateY(-30px) rotate(180deg); opacity: calc(var(--op,0.15)*0.6); }
          100% { transform: translateY(-60px) rotate(360deg); opacity: 0; }
        }
        @keyframes spin       { to { transform: rotate(360deg); } }
        @keyframes slideUp    { from{opacity:0;transform:translateY(28px)} to{opacity:1;transform:translateY(0)} }
        @keyframes popIn      { 0%{transform:scale(0.6) rotate(-8deg);opacity:0} 70%{transform:scale(1.06) rotate(1deg)} 100%{transform:scale(1) rotate(0);opacity:1} }
        @keyframes shimmer    { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
        @keyframes pulseGlow  { 0%,100%{opacity:0.55} 50%{opacity:1} }
        @keyframes bounceIn   { 0%{transform:scale(0.3);opacity:0} 50%{transform:scale(1.05)} 70%{transform:scale(0.95)} 100%{transform:scale(1);opacity:1} }
        @keyframes ringPulse  { 0%,100%{opacity:0.12} 50%{opacity:0.28} }
        @keyframes countBounce{ 0%{transform:scale(1)} 40%{transform:scale(1.22)} 70%{transform:scale(0.93)} 100%{transform:scale(1)} }

        .glass-card {
          background: rgba(255,255,255,0.06);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 28px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.4);
        }
        .shimmer-text {
          background: linear-gradient(90deg,#ff6b6b,#feca57,#48dbfb,#ff9ff3,#ff6b6b);
          background-size: 300% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .slide-up { animation: slideUp 0.5s cubic-bezier(0.22,1,0.36,1) both; }
        .pop-in   { animation: popIn  0.4s cubic-bezier(0.34,1.56,0.64,1) both; }

        .p-card {
          animation: popIn 0.5s cubic-bezier(0.34,1.56,0.64,1) both;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          border-radius: 24px;
          padding: 22px 14px 18px;
          text-align: center;
          position: relative;
          overflow: hidden;
        }
        .p-card:hover {
          transform: translateY(-5px) scale(1.04);
        }
        .p-card::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: 24px;
          background: rgba(255,255,255,0.04);
          opacity: 0;
          transition: opacity 0.2s;
        }
        .p-card:hover::after { opacity: 1; }

        .qr-modal-enter {
          animation: bounceIn 0.4s cubic-bezier(0.34,1.56,0.64,1) both;
        }
        .invite-btn {
          background: rgba(72,219,251,0.13);
          border: 1px solid rgba(72,219,251,0.38);
          color: #48dbfb;
          border-radius: 50px;
          padding: 9px 22px;
          cursor: pointer;
          font-family: 'Fredoka One', cursive;
          font-size: 14px;
          transition: background 0.2s, transform 0.15s;
        }
        .invite-btn:hover {
          background: rgba(72,219,251,0.22);
          transform: translateY(-2px);
        }
        .count-badge {
          animation: countBounce 0.45s ease;
        }
      `}</style>

      {/* ── Particles ── */}
      {particles.map(p => (
        <Particle
          key={p.id}
          style={{
            background: p.color,
            width: p.size,
            height: p.size,
            left: p.left,
            top: p.top,
            opacity: p.opacity,
            animation: `particleFloat ${p.dur} ${p.del} ease-in-out infinite`,
          }}
        />
      ))}

      {/* ── Header ── */}
      <div className="slide-up" style={{ textAlign: "center", marginBottom: 28, position: "relative", zIndex: 2 }}>

        {/* Session pill */}
        <div style={{
          display: "inline-block",
          background: "rgba(254,202,87,0.12)",
          border: "1px solid rgba(254,202,87,0.3)",
          borderRadius: 50,
          padding: "5px 22px",
          marginBottom: 12,
        }}>
          <span style={{
            color: "#feca57",
            fontSize: 12,
            letterSpacing: 3,
            textTransform: "uppercase",
            fontFamily: "'Nunito',sans-serif",
            fontWeight: 700,
          }}>
            Session: {effectiveSessionCode}
          </span>
        </div>

        <h1 className="shimmer-text" style={{ fontSize: "clamp(30px,7vw,54px)", margin: "0 0 14px", lineHeight: 1.1 }}>
          Players Joined!
        </h1>

        {/* Stats row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>

          {/* Player count */}
          <div className="glass-card" style={{ padding: "9px 22px", display: "inline-flex", alignItems: "center", gap: 10 }}>
            
            <span
              key={visibleParticipants.length}
              className="count-badge"
              style={{ color: "#fff", fontSize: 17 }}
            >
              {visibleParticipants.length} Player{visibleParticipants.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Live indicator */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(29,209,161,0.1)", border: "1px solid rgba(29,209,161,0.3)",
            borderRadius: 50, padding: "9px 18px",
          }}>
            <div style={{
              width: 8, height: 8, borderRadius: "50%", background: "#1dd1a1",
              animation: "pulseGlow 1.4s ease-in-out infinite",
            }} />
            <span style={{ color: "#1dd1a1", fontSize: 13, fontFamily: "'Nunito',sans-serif" }}>Live</span>
          </div>

          {/* Invite QR */}
          <button className="invite-btn" onClick={() => setShowQR(true)}>
            Invite QR
          </button>
        </div>
      </div>

      {/* ── Loading ── */}
      {loading ? (
        <VideoLoader title="Loading players..." fullScreen={false} dark />

      ) : visibleParticipants.length === 0 ? (
        /* ── Empty state ── */
        <div className="glass-card slide-up" style={{ maxWidth: 340, margin: "0 auto", padding: "52px 32px", textAlign: "center" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(254,202,87,0.15)", border: "1px solid #feca57", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", color: "#feca57", fontSize: 28, fontWeight: 900 }}>Q</div>
          <h3 style={{ color: "#fff", fontSize: 20, margin: "0 0 8px" }}>Waiting for players...</h3>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 14, fontFamily: "'Nunito',sans-serif", margin: 0 }}>
            Share the session code to let people join!
          </p>
          <div style={{
            marginTop: 24,
            background: "rgba(254,202,87,0.1)", border: "1px solid rgba(254,202,87,0.28)",
            borderRadius: 16, padding: "12px 20px",
          }}>
            <span style={{ color: "#feca57", fontSize: 22, letterSpacing: 4 }}>{effectiveSessionCode}</span>
          </div>
        </div>

      ) : (
        /* ── Player grid ── */
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))",
          gap: 14,
          maxWidth: 980,
          margin: "0 auto",
          position: "relative",
          zIndex: 2,
        }}>
          {visibleParticipants.map((p, i) => {
            const name   = p?.username || "Unknown";
            const accent = ACCENT_COLORS[i % ACCENT_COLORS.length];
            const delay  = `${(i % 12) * 0.045}s`;

            return (
              <div
                key={p.id || i}
                className="p-card"
                style={{
                  animationDelay: delay,
                  background: "rgba(255,255,255,0.06)",
                  backdropFilter: "blur(16px)",
                  border: `1px solid ${accent.bg}44`,
                  boxShadow: `0 8px 32px ${accent.glow}`,
                }}
              >
                {/* Subtle top accent line */}
                <div style={{
                  position: "absolute", top: 0, left: "20%", right: "20%",
                  height: 2, borderRadius: "0 0 4px 4px",
                  background: accent.bg,
                  opacity: 0.6,
                }} />

                {/* Avatar */}
                <div style={{
                  width: 68, height: 68, borderRadius: "50%",
                  border: `2.5px solid ${accent.bg}`,
                  boxShadow: `0 0 14px ${accent.glow}`,
                  overflow: "hidden",
                  margin: "0 auto 12px",
                  background: "rgba(0,0,0,0.2)",
                }}>
                  {typeof renderAvatar === "function" ? renderAvatar(p) : (
                    <img
                      src={getAvatarSrc(p?.avatar_id || 0, p?.avatar_url || null)}
                      alt={name}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  )}
                </div>

                {/* Name */}
                <p style={{
                  color: "#fff",
                  fontSize: 13,
                  margin: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textShadow: "0 1px 6px rgba(0,0,0,0.5)",
                }}>
                  {name}
                </p>

                {/* Joined badge */}
                <div style={{
                  marginTop: 7,
                  display: "inline-block",
                  background: `${accent.bg}1a`,
                  border: `1px solid ${accent.bg}44`,
                  borderRadius: 50,
                  padding: "2px 10px",
                }}>
                  <span style={{ color: accent.bg, fontSize: 10, fontFamily: "'Nunito',sans-serif", letterSpacing: 1 }}>
                    joined
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── QR Modal ── */}
      {showQR && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 300,
          background: "rgba(0,0,0,0.85)",
          backdropFilter: "blur(16px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: 20,
        }}>
          <div className="glass-card qr-modal-enter" style={{
            padding: "40px 36px",
            textAlign: "center",
            maxWidth: 340,
            width: "100%",
          }}>
            <h2 style={{ color: "#48dbfb", fontSize: 26, marginBottom: 4 }}>
              Invite Friends!
            </h2>
            <p style={{ color: "rgba(255,255,255,0.45)", fontFamily: "'Nunito',sans-serif", fontSize: 13, marginBottom: 20 }}>
              Scan to join this session
            </p>

            <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
              <div style={{ background: "#fff", padding: 14, borderRadius: 20 }}>
                <QRCode value={joinUrl} size={168} />
              </div>
            </div>

            {/* Code display */}
            <div style={{
              background: "rgba(254,202,87,0.1)", border: "1px solid rgba(254,202,87,0.28)",
              borderRadius: 14, padding: "10px 18px", marginBottom: 20,
            }}>
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, fontFamily: "'Nunito',sans-serif" }}>Session Code</span>
              <div style={{ color: "#feca57", fontSize: 24, letterSpacing: 5, marginTop: 2 }}>
                {effectiveSessionCode}
              </div>
            </div>

            <button
              onClick={() => setShowQR(false)}
              style={{
                width: "100%",
                background: "linear-gradient(135deg,#ff6b6b,#feca57)",
                border: "none",
                color: "#1a1a2e",
                borderRadius: 16,
                padding: "14px 0",
                cursor: "pointer",
                fontSize: 17,
                fontFamily: "'Fredoka One', cursive",
                boxShadow: "0 8px 24px rgba(255,107,107,0.35)",
                transition: "transform 0.15s, box-shadow 0.15s",
              }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 12px 30px rgba(255,107,107,0.45)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 8px 24px rgba(255,107,107,0.35)"; }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

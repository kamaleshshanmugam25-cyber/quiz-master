import React from "react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/VDlogo.png";

export default function AlreadyJoined() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: "100vh",
      background: "#ffffff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'DM Sans', sans-serif",
      position: "relative",
      overflow: "hidden",
      padding: "16px",
    }}>
      {/* Subtle warm yellow ambient light */}
      <div style={{
        position: "fixed", width: 450, height: 450, borderRadius: "50%",
        top: "-10%", right: "-5%", pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(circle, rgba(249,115,22,0.06) 0%, transparent 70%)",
      }} />
      <div style={{
        position: "fixed", width: 400, height: 400, borderRadius: "50%",
        bottom: "-5%", left: "-5%", pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(circle, rgba(251,146,60,0.04) 0%, transparent 70%)",
      }} />

      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 400 }}>
        {/* Main Card */}
        <div style={{
          background: "#ffffff",
          border: "1.5px solid #fed7aa",
          borderRadius: 28,
          padding: "clamp(28px, 6vw, 44px)",
          boxShadow: "0 20px 60px -10px rgba(234, 88, 12, 0.08), 0 4px 16px rgba(15, 23, 42, 0.03)",
          textAlign: "center",
        }}>
          {/* Logo */}
          <div style={{
            width: 68, height: 68,
            background: "#fff7ed",
            border: "1.5px solid #fed7aa",
            borderRadius: 20,
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 22px",
            boxShadow: "0 4px 14px rgba(234, 88, 12, 0.12)",
          }}>
            <img src={logo} alt="Logo" style={{ height: 40, objectFit: "contain" }} />
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 99, padding: "4px 14px", marginBottom: 12 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#F4BE38", border: "1px solid #0194B4", color: "#172B3A" }} />
            <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", fontWeight: 700, letterSpacing: 1.5, color: "#0194B4", textTransform: "uppercase" }}>
              SESSION ACTIVE
            </span>
          </div>

          <h1 style={{
            margin: "0 0 6px",
            color: "#172B3A",
            fontSize: "clamp(1.6rem, 5vw, 2rem)",
            fontWeight: 800,
            letterSpacing: "-0.02em",
          }}>
            Quiz <span style={{ color: "#0194B4" }}>Master</span>
          </h1>
          <p style={{
            margin: "0 0 28px",
            color: "#64748b",
            fontSize: "0.9rem",
          }}>
            You have an active quiz session in progress
          </p>

          {/* Action buttons */}
          <button
            onClick={() => navigate("/join")}
            className="qm-btn-teal"
            style={{
              width: "100%",
              minHeight: 44,
              padding: "0 24px",
              marginBottom: 12,
              fontWeight: 600,
              fontSize: "0.95rem",
              fontFamily: "'DM Sans', sans-serif",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
            Resume or Join Session
          </button>

          <button
            onClick={() => navigate("/admin-login")}
            style={{
              width: "100%",
              padding: "15px 24px",
              background: "#ffffff",
              border: "1.5px solid #fed7aa",
              borderRadius: 14,
              color: "#172B3A",
              fontWeight: 700,
              fontSize: "0.95rem",
              fontFamily: "'DM Sans', sans-serif",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
              transition: "all 0.2s",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "#fff7ed";
              e.currentTarget.style.borderColor = "#0194B4";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.style.borderColor = "#fed7aa";
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0194B4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              <path d="M4.93 4.93a10 10 0 0 0 0 14.14" />
            </svg>
            Host a Presentation
          </button>
        </div>
      </div>
    </div>
  );
}

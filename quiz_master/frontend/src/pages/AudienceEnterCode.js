import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import logo from "../assets/VDlogo.png";

export default function AudienceEnterCode() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const codeParam = params.get("code");
    if (codeParam) {
      setCode(codeParam.toUpperCase().slice(0, 6));
    }
  }, [location.search]);

  const hasActiveSession = useCallback((sessionCode) => {
    const token = localStorage.getItem(`joined_token_${sessionCode}`);
    const name = sessionStorage.getItem(`playerName_${sessionCode}`);
    const ended = sessionStorage.getItem(`session_ended_${sessionCode}`);
    return Boolean(token && name && !ended);
  }, []);

  const validateAndProceed = useCallback(async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || trimmed.length < 6) {
      setError("Please enter a valid 6-digit PIN");
      return;
    }
    setLoading(true);
    setError("");
    try {
      if (hasActiveSession(trimmed)) {
        navigate(`/already-joined?code=${trimmed}`);
        return;
      }
      const { data: pinData } = await axios.get(apiUrl(`api/validate-pin/${trimmed}/`));
      if (!pinData?.valid) {
        setError("Invalid session code");
        return;
      }
      const { data: session } = await axios.get(apiUrl(`api/session/${trimmed}/`));
      if (session?.ended || session?.finished) {
        setError("This session has already concluded.");
        return;
      }
      navigate(`/join/details?code=${trimmed}`);
    } catch {
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [code, hasActiveSession, navigate]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F8FAF9",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', sans-serif",
      padding: 16,
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Subtle warm orange ambient light */}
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

      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 390 }}>
        {/* Card */}
        <div style={{
          background: "#F8FAF9",
          border: "1.5px solid #0194B4",
          borderRadius: 28,
          padding: "clamp(28px, 6vw, 42px)",
          boxShadow: "0 20px 60px -10px rgba(234, 88, 12, 0.08), 0 4px 16px rgba(15, 23, 42, 0.03)",
          textAlign: "center",
        }}>
          {/* Logo container */}
          <div style={{
            width: 64, height: 64, borderRadius: 20,
            background: "#E0F4F8",
            border: "1.5px solid #0194B4",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px",
            boxShadow: "0 4px 14px rgba(1, 148, 180, 0.18)",
          }}>
            <img src={logo} alt="logo" style={{ width: 38, height: 38, objectFit: "contain" }} />
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "#E0F4F8", border: "1px solid #0194B4", borderRadius: 99, padding: "4px 14px", marginBottom: 12 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#F4BE38" }} />
            <span style={{ fontSize: 10, fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', sans-serif", letterSpacing: 1.5, color: "#172B3A", textTransform: "uppercase", fontWeight: 900 }}>
              ENTER CODE
            </span>
          </div>

          <h2 style={{ margin: "0 0 6px", color: "#172B3A", fontSize: "1.65rem", fontWeight: 800, letterSpacing: "-0.02em" }}>
            Join <span style={{ color: "#172B3A" }}>Session</span>
          </h2>
          <p style={{ margin: "0 0 24px", color: "#172B3A", fontSize: "0.95rem", fontWeight: 700 }}>
            Enter your 6-digit presentation PIN
          </p>

          {/* Code input */}
          <input
            value={code}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && validateAndProceed()}
            placeholder="• • • • • •"
            maxLength={6}
            style={{
              width: "100%",
              boxSizing: "border-box",
              textAlign: "center",
              letterSpacing: "0.45em",
              fontSize: "1.8rem",
              fontWeight: 800,
              padding: "16px",
              borderRadius: 16,
              border: error
                ? "2px solid #ef4444"
                : "2px solid #e2e8f0",
              background: error
                ? "#fef2f2"
                : "#f8fafc",
              color: error ? "#b91c1c" : "#172B3A",
              outline: "none",
              fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', sans-serif",
              transition: "border-color 0.2s, background 0.2s, box-shadow 0.2s",
              caretColor: "#0194B4",
            }}
            onFocus={e => {
              if (!error) {
                e.currentTarget.style.borderColor = "#0194B4";
                e.currentTarget.style.background = "#ffffff";
                e.currentTarget.style.boxShadow = "0 0 0 3px rgba(1, 148, 180, 0.22)";
              }
            }}
            onBlur={e => {
              if (!error) {
                e.currentTarget.style.borderColor = "#e2e8f0";
                e.currentTarget.style.background = "#f8fafc";
                e.currentTarget.style.boxShadow = "none";
              }
            }}
          />

          {/* Error Message */}
          {error && (
            <div style={{
              marginTop: 12,
              display: "flex", alignItems: "center", gap: 8,
              background: "#fff1f2",
              border: "1px solid #fecdd3",
              borderRadius: 12, padding: "10px 14px",
              textAlign: "left",
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <p style={{ margin: 0, color: "#DC2626", fontSize: "0.85rem", fontWeight: 600 }}>{error}</p>
            </div>
          )}

          {/* Join button (Executive Orange) */}
          <button
            onClick={validateAndProceed}
            disabled={loading || !code.trim()}
            className="qm-btn-teal"
            style={{
              width: "100%", marginTop: 18,
              padding: "0 20px",
              fontWeight: 600, fontSize: "0.9rem",
              fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', sans-serif",
              minHeight: 44,
              cursor: loading || !code.trim() ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}
          >
            {loading ? (
              <>
                <div style={{
                  width: 16, height: 16,
                  border: "2px solid rgba(255,255,255,0.4)",
                  borderTopColor: "#fff",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                }} />
                Checking Session…
              </>
            ) : (
              <>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Join Session
              </>
            )}
          </button>

          {/* Back to Home */}
          <button
            onClick={() => navigate("/")}
            style={{
              marginTop: 14, background: "none", border: "none",
              color: "#172B3A", fontSize: "0.9rem", fontWeight: 800, fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', sans-serif",
              cursor: "pointer", display: "flex", alignItems: "center",
              justifyContent: "center", gap: 6, width: "100%",
              transition: "color 0.2s",
            }}
            onMouseEnter={e => e.currentTarget.style.color = "#172B3A"}
            onMouseLeave={e => e.currentTarget.style.color = "#64748b"}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back to Home
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

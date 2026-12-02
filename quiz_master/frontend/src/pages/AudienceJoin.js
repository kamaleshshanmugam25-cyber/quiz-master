import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import { useProfile } from "../context/ProfileContext";
import logo from "../assets/VDlogo.png";

export default function AudienceJoin() {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [checking, setChecking] = useState(false);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const checkTimerRef = useRef(null);
  const { setProfileUsername } = useProfile();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const codeParam = params.get("code");
    if (codeParam) {
      const cleanCode = codeParam.toUpperCase().slice(0, 6);
      setCode(cleanCode);

      // Check session status
      axios.get(apiUrl(`api/session/${cleanCode}/`))
        .then((res) => {
          if (res.data?.ended || res.data?.finished) {
            setSessionEnded(true);
            setError("This quiz session has already concluded.");
          } else if (res.data?.started) {
            setSessionStarted(true);
          }
        })
        .catch(() => {});
    } else {
      navigate("/join");
    }
  }, [location.search, navigate]);

  const checkAvailability = useCallback(async (name) => {
    if (!name.trim() || !code) {
      setUsernameAvailable(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const { data } = await axios.get(
        apiUrl(`api/check-username/${code}/?username=${encodeURIComponent(name.trim())}`)
      );
      setUsernameAvailable(data.available);
      if (!data.available) {
        // If the player already joined under this name on this device, allow rejoining
        const savedName = sessionStorage.getItem(`playerName_${code}`) || localStorage.getItem("playerName");
        if (savedName && savedName.trim().toLowerCase() === name.trim().toLowerCase()) {
          setUsernameAvailable(true);
          setError("");
        } else {
          setError("This name is already in use by another participant");
        }
      } else {
        setError("");
      }
    } catch {
      setUsernameAvailable(null);
    } finally {
      setChecking(false);
    }
  }, [code]);

  useEffect(() => {
    if (checkTimerRef.current) clearTimeout(checkTimerRef.current);
    if (!username.trim()) {
      setUsernameAvailable(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    checkTimerRef.current = setTimeout(() => {
      checkAvailability(username);
    }, 400);
    return () => clearTimeout(checkTimerRef.current);
  }, [username, checkAvailability]);

  const join = async () => {
    const trimmedName = username.trim();
    if (!trimmedName) {
      setError("Please enter your name");
      return;
    }
    if (sessionEnded) {
      setError("This quiz session has already concluded.");
      return;
    }
    if (usernameAvailable === false) {
      setError("Please choose a different display name");
      return;
    }

    setLoading(true);
    setError("");

    let joinData = null;
    try {
      const resp = await axios.post(apiUrl(`api/join/${code}/`), {
        username: trimmedName,
        avatar_id: 0,
      });
      joinData = resp.data;
    } catch (apiErr) {
      console.error("API Join Error:", apiErr);
      const errMsg = apiErr?.response?.data?.error;
      if (apiErr?.response?.status === 410 || errMsg?.includes("concluded") || errMsg?.includes("ended")) {
        setSessionEnded(true);
        setError("This quiz session has already concluded.");
      } else if (errMsg) {
        setError(errMsg);
      } else {
        setError("Unable to connect to session server. Please try again.");
      }
      setLoading(false);
      return;
    }

    try {
      if (joinData && (joinData.session_id || joinData.id)) {
        const normalizedCode = code.trim().toUpperCase();
        try {
          sessionStorage.setItem("sessionId", normalizedCode);
          sessionStorage.setItem("playerName", trimmedName);
          sessionStorage.setItem(`playerName_${normalizedCode}`, trimmedName);
          sessionStorage.setItem("selectedAvatar", String(joinData.avatar_id ?? 0));
          sessionStorage.setItem(`selectedAvatar_${normalizedCode}`, String(joinData.avatar_id ?? 0));
          localStorage.setItem("playerName", trimmedName);
          localStorage.setItem(`joined_token_${normalizedCode}`, joinData.token || `joined_${joinData.id}`);
          sessionStorage.removeItem(`session_ended_${normalizedCode}`);
        } catch (storageErr) {
          console.warn("Storage error:", storageErr);
        }

        if (typeof setProfileUsername === "function") {
          try { setProfileUsername(trimmedName); } catch (_) {}
        }

        // If quiz is already in progress, take the attendee straight to live questions!
        if (joinData.started || sessionStarted) {
          navigate(`/answer/${normalizedCode}`);
        } else {
          navigate(`/lobby/${normalizedCode}`);
        }
      } else {
        setError(joinData?.error || "Failed to join session");
      }
    } catch (routingErr) {
      console.error("Routing error:", routingErr);
      const normalizedCode = code.trim().toUpperCase();
      if (joinData?.started || sessionStarted) {
        window.location.href = `/answer/${normalizedCode}`;
      } else {
        window.location.href = `/lobby/${normalizedCode}`;
      }
    } finally {
      setLoading(false);
    }
  };

  const availabilityBorder = usernameAvailable === true
    ? "#10b981"
    : usernameAvailable === false
    ? "#ef4444"
    : "#e2e8f0";

  const isDisabled = loading || sessionEnded || usernameAvailable === false || checking || !username.trim();

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F8FAF9",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'DM Sans', sans-serif",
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

      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 400 }}>
        {/* Card */}
        <div style={{
          background: "#F8FAF9",
          border: "1.5px solid #0194B4",
          borderRadius: 28,
          overflow: "hidden",
          boxShadow: "0 20px 60px -10px rgba(234, 88, 12, 0.08), 0 4px 16px rgba(15, 23, 42, 0.03)",
        }}>
          {/* Header Banner */}
          <div style={{
            background: "#E0F4F8",
            borderBottom: "1px solid #0194B4",
            padding: "28px 24px 22px",
            textAlign: "center",
          }}>
            <div style={{
              width: 60, height: 60, borderRadius: 18,
              background: "#F8FAF9",
              border: "1.5px solid #0194B4",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 16px",
              boxShadow: "0 4px 14px rgba(234, 88, 12, 0.12)",
            }}>
              <img src={logo} alt="logo" style={{ width: 36, height: 36, objectFit: "contain" }} />
            </div>

            {/* Status Pill */}
            {sessionStarted && !sessionEnded ? (
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                background: "#F8FAF9",
                border: "1px solid #0194B4",
                borderRadius: 99,
                padding: "5px 14px",
                marginBottom: 10,
              }}>
                <span style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#F4BE38",
                  boxShadow: "0 0 6px rgba(234,88,12,0.6)",
                  animation: "pulseDot 1.5s infinite ease-in-out",
                }} />
                <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: 1.5, color: "#172B3A", textTransform: "uppercase", fontWeight: 900 }}>
                  LIVE QUIZ IN PROGRESS · PIN #{code}
                </span>
              </div>
            ) : (
              <div style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                background: "#F8FAF9",
                border: "1px solid #0194B4",
                borderRadius: 99,
                padding: "4px 14px",
                marginBottom: 10,
              }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#F4BE38" }} />
                <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: 1.5, color: "#172B3A", textTransform: "uppercase", fontWeight: 900 }}>
                  SESSION PIN #{code}
                </span>
              </div>
            )}

            <h2 style={{ margin: "0 0 4px", color: "#172B3A", fontSize: "1.35rem", fontWeight: 800, letterSpacing: "-0.02em" }}>
              Attendee Profile
            </h2>
            <p style={{ margin: 0, color: "#172B3A", fontSize: "0.9rem", fontWeight: 700 }}>
              {sessionStarted && !sessionEnded
                ? "Enter your name to jump right into the live quiz"
                : "Enter your display name to enter the lounge"}
            </p>
          </div>

          {/* Form Body */}
          <div style={{ padding: "26px 24px" }}>
            {/* Error Message */}
            {error && (
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                background: "#fff1f2",
                border: "1px solid #fecdd3",
                borderRadius: 12, padding: "10px 14px", marginBottom: 16,
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <p style={{ margin: 0, color: "#DC2626", fontSize: "0.85rem", fontWeight: 600 }}>{error}</p>
              </div>
            )}

            {/* Name Label */}
            <label style={{
              display: "block",
              color: "#172B3A", fontSize: "0.75rem", fontWeight: 900,
              letterSpacing: "1.5px",
              textTransform: "uppercase",
              fontFamily: "'DM Mono', monospace",
              marginBottom: 8,
            }}>
              Your Name / Title
            </label>

            {/* Name Input */}
            <input
              type="text"
              placeholder="e.g. kamalesh"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && join()}
              maxLength={30}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "14px 16px",
                borderRadius: 14,
                border: `2px solid ${availabilityBorder}`,
                background: "#f8fafc",
                color: "#172B3A",
                fontSize: "0.95rem",
                fontWeight: 600,
                fontFamily: "'DM Sans', sans-serif",
                outline: "none",
                transition: "border-color 0.2s, background 0.2s, box-shadow 0.2s",
                caretColor: "#0194B4",
              }}
              onFocus={e => {
                if (!usernameAvailable) {
                  e.currentTarget.style.borderColor = "#0194B4";
                  e.currentTarget.style.background = "#ffffff";
                  e.currentTarget.style.boxShadow = "0 0 0 3px rgba(234, 88, 12, 0.15)";
                }
              }}
              onBlur={e => {
                if (!usernameAvailable) {
                  e.currentTarget.style.borderColor = availabilityBorder;
                  e.currentTarget.style.background = "#f8fafc";
                  e.currentTarget.style.boxShadow = "none";
                }
              }}
            />

            {/* Availability status */}
            {username.trim() && (
              <p style={{
                margin: "8px 0 0",
                fontSize: "0.8rem",
                fontWeight: 600,
                display: "flex", alignItems: "center", gap: 5,
                color: checking
                  ? "#64748b"
                  : usernameAvailable === true
                  ? "#059669"
                  : usernameAvailable === false
                  ? "#DC2626"
                  : "#64748b",
              }}>
                {checking && (
                  <span style={{
                    width: 10, height: 10, borderRadius: "50%",
                    border: "2px solid #e2e8f0",
                    borderTopColor: "#0194B4",
                    display: "inline-block",
                    animation: "spin 0.7s linear infinite",
                  }} />
                )}
                {checking ? "Checking availability…"
                  : usernameAvailable === true ? "✓ Name is available"
                  : usernameAvailable === false ? "✗ Name already taken"
                  : ""}
              </p>
            )}

            {/* Join button (Ocean Teal Primary with Global Hover) */}
            <button
              onClick={join}
              disabled={isDisabled}
              className="qm-btn-teal"
              style={{
                width: "100%", marginTop: 22,
                minHeight: 44,
                padding: "0 20px",
                fontWeight: 600, fontSize: "0.92rem",
                fontFamily: "'DM Sans', sans-serif",
                cursor: isDisabled ? "not-allowed" : "pointer",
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
                  {sessionStarted ? "Connecting to Live Quiz…" : "Entering Lounge…"}
                </>
              ) : (
                <>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  {sessionStarted ? "Join Live Quiz in Progress" : "Enter Session Lounge"}
                </>
              )}
            </button>

            {/* Back to PIN */}
            <button
              onClick={() => navigate("/join")}
              style={{
                marginTop: 14, background: "none", border: "none",
                color: "#172B3A", fontSize: "0.9rem",
                fontWeight: 600, fontFamily: "'DM Sans', sans-serif",
                cursor: "pointer", width: "100%",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                padding: "6px 0",
                transition: "color 0.2s",
              }}
              onMouseEnter={e => e.currentTarget.style.color = "#172B3A"}
              onMouseLeave={e => e.currentTarget.style.color = "#64748b"}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Change Session PIN
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulseDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
        }
      `}</style>
    </div>
  );
}

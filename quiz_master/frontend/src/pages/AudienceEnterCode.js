import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import logo from "../assets/logo.png";

export default function AudienceEnterCode() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const validateAndProceed = async () => {
    const trimmed = (code || "").trim().toUpperCase();
    if (!trimmed) {
      setError("Please enter a Game Code");
      return;
    }
    // Client-side guard: if this device already joined this session, redirect
    try {
      const tokenKey = `joined_token_${trimmed}`;
      const token = localStorage.getItem(tokenKey);
      if (token) {
        navigate(`/already-joined?code=${encodeURIComponent(trimmed)}`);
        return;
      }
    } catch {}
    setLoading(true);
    setError("");
    try {
      const r = await axios.get(apiUrl(`api/validate-pin/${encodeURIComponent(trimmed)}/`));
      if (r.data && r.data.valid) {
        // Check if quiz has already started
        try {
          const sessionResponse = await axios.get(apiUrl(`api/session/${trimmed}/`));
          const sessionData = sessionResponse.data;
          
          if (sessionData.started) {
            setError("The quiz has already started. New participants cannot join.");
            setLoading(false);
            return;
          }
        } catch (sessionError) {
          console.error("Error checking session status:", sessionError);
          // Continue with normal flow if session check fails
        }
        
        navigate(`/join/details?code=${encodeURIComponent(trimmed)}`);
      } else {
        setError("Invalid Game Code. Please try again.");
      }
    } catch (e) {
      setError("Invalid Game Code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      validateAndProceed();
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 50%, #ff6b9d 100%)",
      backgroundSize: "400% 400%",
      animation: "gradientShift 8s ease infinite",
      fontFamily: "'Inter', 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif"
    }}>
      <div style={{
        background: "#fff",
        padding: 32,
        borderRadius: 20,
        boxShadow: "0 20px 60px rgba(0,0,0,0.15), 0 8px 25px rgba(0,0,0,0.1)",
        textAlign: "center",
        width: "90%",
        maxWidth: 400
      }}>
        <div style={{
          width: "80px",
          height: "80px",
          borderRadius: "50%",
          overflow: "hidden",
          margin: "0 auto 16px",
          boxShadow: "0 8px 25px rgba(0,0,0,0.15)"
        }}>
          <img src={logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        <h1 style={{ marginTop: 0, marginBottom: 8, color: "#1d1d1f" }}>Enter Game Code</h1>
        <p style={{ marginTop: 0, marginBottom: 24, color: "#666" }}>Join a quiz by entering the Game Code</p>
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Game Code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={handleKeyDown}
            style={{
              width: "100%",
              padding: "16px 20px",
              borderRadius: 12,
              border: error ? "2px solid #ef4444" : "2px solid #e1e5e9",
              fontSize: 16,
              boxSizing: "border-box",
              fontFamily: "'Inter', 'Poppins', sans-serif",
              transition: "all 0.3s ease",
              outline: "none",
              backgroundColor: error ? "#fef2f2" : "#fafbfc"
            }}
          />
          {error && (
            <div style={{ marginTop: 8, color: "#ef4444", fontSize: 14 }}>{error}</div>
          )}
        </div>
        <button
          onClick={validateAndProceed}
          disabled={loading}
          style={{
            width: "100%",
            padding: "16px 24px",
            borderRadius: 16,
            border: "none",
            background: loading ? "#ccc" : "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
            color: "#fff",
            fontWeight: 700,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 16,
            fontFamily: "'Inter', 'Poppins', sans-serif",
            boxShadow: loading ? "none" : "0 8px 25px rgba(139, 92, 246, 0.3)",
            transition: "all 0.3s ease"
          }}
        >
          {loading ? "Checking..." : "Enter"}
        </button>
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: "14px 24px",
            marginTop: 16,
            borderRadius: 16,
            border: "2px solid #8b5cf6",
            background: "#fff",
            color: "#8b5cf6",
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "'Inter', 'Poppins', sans-serif",
            fontSize: 16,
            transition: "all 0.3s ease"
          }}
        >
          Back to Home
        </button>
      </div>
      <style>{`
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
      `}</style>
    </div>
  );
}



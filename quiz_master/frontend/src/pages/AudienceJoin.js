import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";

export default function AudienceJoin() {
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Extract session code from URL parameters
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (codeFromUrl) {
      setSessionId(codeFromUrl.toUpperCase());
    }
  }, [searchParams]);

  const join = async () => {
    if (!username.trim() || !sessionId.trim()) {
      alert("Please provide both username and session ID");
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post(`http://localhost:8000/api/join/${encodeURIComponent(sessionId)}/`, {
        username: username.trim()
      });
      
      if (response.data) {
        localStorage.setItem("playerName", username.trim());
        localStorage.setItem(`playerName_${sessionId.trim()}`, username.trim());
        localStorage.setItem("sessionId", sessionId.trim());
        navigate(`/lobby/${encodeURIComponent(sessionId)}`);
      }
    } catch (error) {
      if (error.response?.status === 404) {
        alert("Invalid session ID. Please check and try again.");
      } else {
        alert("Failed to join session. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)"
    }}>
      <div style={{
        background: "#fff",
        padding: 32,
        borderRadius: 12,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        textAlign: "center",
        width: 400
      }}>
        <h1 style={{ marginTop: 0, marginBottom: 24, color: "#333" }}>Join Quiz Session</h1>
        <p style={{ marginBottom: 24, color: "#666" }}>Enter your details to join the quiz</p>
        
        <div style={{ marginBottom: 16 }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }}>
          <input
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "1px solid #ddd",
              fontSize: 16,
              boxSizing: "border-box"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
          />
        </div>
        
        <div style={{ marginBottom: 24 }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }}>
          <input
            type="text"
            placeholder="Enter session ID"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value.toUpperCase())}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "1px solid #ddd",
              fontSize: 16,
              boxSizing: "border-box"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
          />
        </div>
        
        <button
          onClick={join}
          disabled={loading}
          style={{
            width: "100%",
            padding: 14,
            borderRadius: 8,
            border: "none",
            background: loading ? "#ccc" : "#6a11cb",
            color: "#fff",
            fontWeight: 700,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 16
          }}
        >
          {loading ? "Joining..." : "Join Session"}
        </button>
        
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: 10,
            marginTop: 12,
            borderRadius: 8,
            border: "2px solid #6a11cb",
            background: "#fff",
            color: "#6a11cb",
            fontWeight: 700,
            cursor: "pointer"
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

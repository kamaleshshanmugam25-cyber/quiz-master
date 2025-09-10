import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function AlreadyJoined() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const code = (params.get("code") || "").toUpperCase();

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#8B5CF6",
      padding: 20,
      fontFamily: "'Inter', 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif"
    }}>
      <div style={{
        background: "#fff",
        padding: 32,
        borderRadius: 20,
        boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
        textAlign: "center",
        width: "90%",
        maxWidth: 420
      }}>
        <h1 style={{ margin: 0, marginBottom: 12, color: "#8B5CF6" }}>Already Joined</h1>
        <p style={{ marginTop: 0, marginBottom: 24, color: "#6B7280" }}>
          You have already joined this session on this device.
        </p>
        {code && (
          <button
            onClick={() => {
              try {
                const paramCode = (code || "").toUpperCase();
                const stored = (sessionStorage.getItem("sessionId") || "").toUpperCase();
                const target = (paramCode || stored || "").trim();
                if (target) {
                  navigate(`/lobby/${encodeURIComponent(target)}`);
                }
              } catch {
                // Fallback: just try with the param code
                navigate(`/lobby/${encodeURIComponent(code)}`);
              }
            }}
            style={{
              width: "100%",
              padding: "14px 24px",
              borderRadius: 16,
              border: "none",
              background: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
              fontSize: 16,
              boxShadow: "0 8px 25px rgba(139, 92, 246, 0.3)"
            }}
          >
            Go to Lobby
          </button>
        )}
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: "12px 24px",
            marginTop: 12,
            borderRadius: 16,
            border: "2px solid #8b5cf6",
            background: "#fff",
            color: "#8b5cf6",
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 16
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}



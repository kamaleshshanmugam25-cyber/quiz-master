import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";

export default function AlreadyJoined() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const code = (params.get("code") || "").trim(); // 👈 no uppercasing

  useEffect(() => {
    const checkSessionStatus = async () => {
      if (!code) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(apiUrl(`api/session/${code}/`));
        setSessionInfo(response.data);
      } catch (error) {
        console.error("Error checking session status:", error);
      } finally {
        setLoading(false);
      }
    };

    checkSessionStatus();
  }, [code]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#8B5CF6",
        padding: 20,
        fontFamily: "'Inter', 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: 32,
          borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          textAlign: "center",
          width: "90%",
          maxWidth: 420,
        }}
      >
        <h1 style={{ margin: 0, marginBottom: 12, color: "#8B5CF6" }}>
          {loading ? "Checking Session..." : sessionInfo?.started ? "Quiz in Progress" : "Already Joined"}
        </h1>
        <p style={{ marginTop: 0, marginBottom: 24, color: "#6B7280" }}>
          {loading 
            ? "Please wait while we check the session status..."
            : sessionInfo?.started 
              ? "The quiz has already started. You were already in the game session."
              : "You have already joined this session on this device."
          }
        </p>
        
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
            fontSize: 16,
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

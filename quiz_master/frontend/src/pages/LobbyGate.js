import React from "react";
import { useParams, Navigate } from "react-router-dom";
import Lobby from "./Lobby";

export default function LobbyGate() {
  const { sessionCode } = useParams();
  const normalizedSessionCode = String(sessionCode || "").trim().toUpperCase();

  // Check minimal join prerequisites: per-tab player name AND per-session device token
  const playerName = sessionStorage.getItem(`playerName_${normalizedSessionCode}`) || sessionStorage.getItem("playerName");
  const token = (() => {
    try { return localStorage.getItem(`joined_token_${normalizedSessionCode}`); } catch { return null; }
  })();

  if (!playerName || String(playerName).trim() === "" || !token) {
    return <Navigate to={`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`} replace />;
  }

  return <Lobby />;
}

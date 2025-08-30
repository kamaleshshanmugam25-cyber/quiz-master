import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

export default function Lobby() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [participants, setParticipants] = useState([]);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ws, setWs] = useState(null);
  const [playerName, setPlayerName] = useState(() => {
    // Get playerName specific to this session to prevent conflicts
    const sessionPlayerName = localStorage.getItem(`playerName_${sessionCode}`);
    const globalPlayerName = localStorage.getItem("playerName");
    console.log("Lobby - Session-specific playerName:", sessionPlayerName);
    console.log("Lobby - Global playerName:", globalPlayerName);
    return sessionPlayerName || globalPlayerName;
  });
  
  // Debug logging to check playerName value
  console.log("Lobby - playerName from state:", playerName);
  console.log("Lobby - sessionCode:", sessionCode);

  // Log initial playerName when component mounts
  useEffect(() => {
    console.log("Lobby - Component mounted with playerName:", playerName);
    console.log("Lobby - localStorage playerName:", localStorage.getItem("playerName"));
  }, []);

  // Monitor localStorage changes for playerName
  useEffect(() => {
    const checkPlayerName = () => {
      const sessionPlayerName = localStorage.getItem(`playerName_${sessionCode}`);
      const globalPlayerName = localStorage.getItem("playerName");
      console.log("Lobby - Checking localStorage, session-specific:", sessionPlayerName, "global:", globalPlayerName, "state:", playerName);
      
      // Only update if playerName is empty/undefined, don't overwrite with another user's name
      if (!playerName && (sessionPlayerName || globalPlayerName)) {
        const newPlayerName = sessionPlayerName || globalPlayerName;
        console.log("Lobby - Setting initial playerName to:", newPlayerName);
        setPlayerName(newPlayerName);
      } else if (playerName && sessionPlayerName && sessionPlayerName !== playerName) {
        console.log("Lobby - WARNING: Session localStorage changed from", playerName, "to", sessionPlayerName, "- NOT updating to prevent overwrite");
      }
    };

    // Check immediately
    checkPlayerName();
    
    // Set up interval to check for changes
    const interval = setInterval(checkPlayerName, 1000);
    
    return () => clearInterval(interval);
  }, [playerName, sessionCode]);

  useEffect(() => {
    const connectWebSocket = () => {
      const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
      const websocket = new WebSocket(wsUrl);

      websocket.onopen = () => {
        console.log("Lobby - WebSocket connected, joining with playerName:", playerName);
        // Join the session
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName
        }));
      };

      websocket.onmessage = (event) => {
        let data = null;
        try {
          if (event && typeof event.data === "string" && event.data.trim() !== "") {
            data = JSON.parse(event.data);
          } else if (event && typeof event.data === "object" && event.data !== null) {
            data = event.data;
          }
        } catch (e) {
          console.warn("Received non-JSON WebSocket message in Lobby:", event?.data);
          return;
        }
        if (!data || typeof data !== "object") {
          return;
        }
        
        if (data.type === 'lobby_update') {
          console.log("Lobby - Received lobby_update:", data);
          console.log("Lobby - Setting participants to:", data.participants);
          setParticipants(data.participants);
        } else if (data.type === 'quiz_started') {
          navigate(`/answer/${sessionCode}`);
        } else if (data.type === 'quiz_ended') {
          navigate(`/result/${sessionCode}`);
        }
      };

      websocket.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      websocket.onclose = () => {
        console.log("WebSocket disconnected");
        // Try to reconnect after a delay
        setTimeout(connectWebSocket, 3000);
      };

      setWs(websocket);
    };

    const loadSessionInfo = async () => {
      try {
        const response = await axios.get(`http://localhost:8000/api/session/${sessionCode}/`);
        setSessionInfo(response.data);
      } catch (error) {
        console.error("Failed to load session info:", error);
        alert("Failed to load session information");
      } finally {
        setLoading(false);
      }
    };

    loadSessionInfo();
    connectWebSocket();

    // Poll for participants
    const participantInterval = setInterval(async () => {
      try {
        const response = await axios.get(`http://localhost:8000/api/session/${sessionCode}/participants/`);
        console.log("Lobby - API participants response:", response.data);
        const usernames = response.data.map(p => p.username);
        console.log("Lobby - Setting participants from API to:", usernames);
        setParticipants(usernames);
      } catch (error) {
        console.error("Failed to fetch participants:", error);
      }
    }, 2000);

    return () => {
      if (ws) {
        ws.close();
      }
      clearInterval(participantInterval);
    };
  }, [sessionCode, playerName, navigate]);

  if (loading) {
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
          padding: 40,
          borderRadius: 12,
          textAlign: "center"
        }}>
          <h2>Loading...</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20
    }}>
      <div style={{
        maxWidth: 800,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 12,
        padding: 32,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
      }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <h1 style={{ margin: "0 0 8px 0", color: "#333" }}>Quiz Lobby</h1>
          <p style={{ margin: "0 0 16px 0", color: "#666" }}>
            Session ID: <strong>{sessionCode}</strong>
          </p>
          <p style={{ margin: 0, color: "#666" }}>
            Welcome, <strong>{playerName}</strong>!
          </p>
        </div>

        <div style={{
          border: "2px solid #e0e0e0",
          borderRadius: 12,
          padding: 24,
          marginBottom: 24
        }}>
          <h2 style={{ margin: "0 0 16px 0", color: "#333" }}>
            Participants ({participants.length})
          </h2>
          
          {participants.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: 20,
              color: "#666",
              fontSize: 16
            }}>
              Waiting for participants to join...
            </div>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: 12
            }}>
              {participants.map((participant, index) => (
                <div
                  key={index}
                  style={{
                    background: "#f8f9ff",
                    border: "1px solid #e0e0e0",
                    borderRadius: 8,
                    padding: 12,
                    textAlign: "center"
                  }}
                >
                  <div style={{
                    background: "#6a11cb",
                    color: "#fff",
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 8px auto",
                    fontWeight: 600
                  }}>
                    {participant.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ fontWeight: 600, color: "#333" }}>
                    {participant}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{
          background: "#f8f9ff",
          border: "2px solid #6a11cb",
          borderRadius: 12,
          padding: 20,
          textAlign: "center"
        }}>
          <h3 style={{ margin: "0 0 12px 0", color: "#333" }}>
            Waiting for Host to Start
          </h3>
          <p style={{ margin: 0, color: "#666" }}>
            The quiz will begin automatically when the host starts the session.
          </p>
        </div>

        <div style={{ textAlign: "center", marginTop: 24 }}>
          <button
            onClick={() => navigate("/")}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: "2px solid #6a11cb",
              background: "#fff",
              color: "#6a11cb",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Leave Session
          </button>
        </div>
      </div>
    </div>
  );
}



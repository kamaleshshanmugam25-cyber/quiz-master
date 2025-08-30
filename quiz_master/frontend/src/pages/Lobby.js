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

  // Calculate positions for circular layout
  const calculatePosition = (index, total, radius = 200) => {
    if (total === 1) return { x: 0, y: 0 };
    
    const angle = (index * 2 * Math.PI) / total - Math.PI / 2;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    };
  };

  // Generate random background colors for avatars
  const avatarColors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
    '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D7BDE2'
  ];

  const getAvatarColor = (index) => {
    return avatarColors[index % avatarColors.length];
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#8B5CF6"
      }}>
        <div style={{
          background: "#fff",
          padding: 40,
          borderRadius: 20,
          textAlign: "center",
          boxShadow: "0 20px 40px rgba(0,0,0,0.1)"
        }}>
          <h2 style={{ margin: 0, color: "#8B5CF6" }}>Loading...</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "#8B5CF6",
      padding: 20,
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
    }}>
      <div style={{
        maxWidth: 1000,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 24,
        padding: 40,
        boxShadow: "0 20px 40px rgba(0,0,0,0.15)"
      }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h1 style={{ 
            margin: "0 0 12px 0", 
            color: "#8B5CF6", 
            fontSize: "2.5rem",
            fontWeight: "700"
          }}>
            Quiz Lobby
          </h1>
          <p style={{ 
            margin: "0 0 8px 0", 
            color: "#6B7280",
            fontSize: "1.1rem"
          }}>
            Session ID: <strong style={{ color: "#8B5CF6" }}>{sessionCode}</strong>
          </p>
          <p style={{ 
            margin: 0, 
            color: "#6B7280",
            fontSize: "1.1rem"
          }}>
            Welcome, <strong style={{ color: "#8B5CF6" }}>{playerName}</strong>!
          </p>
        </div>

        {/* Participants Circle */}
        <div style={{
          border: "3px solid #F3F4F6",
          borderRadius: 24,
          padding: 40,
          marginBottom: 32,
          background: "#FAFAFA"
        }}>
          <h2 style={{ 
            margin: "0 0 32px 0", 
            color: "#374151",
            textAlign: "center",
            fontSize: "1.8rem",
            fontWeight: "600"
          }}>
            Players ({participants.length})
          </h2>
          
          {participants.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: 60,
              color: "#9CA3AF",
              fontSize: "1.2rem"
            }}>
              Waiting for players to join...
            </div>
          ) : (
            <div style={{
              position: "relative",
              width: "100%",
              height: "400px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}>
              {/* Center "You" player */}
              {playerName && (
                <div style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  zIndex: 10
                }}>
                  <div style={{
                    background: "#8B5CF6",
                    color: "#fff",
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 12px auto",
                    fontWeight: "700",
                    fontSize: "1.5rem",
                    boxShadow: "0 8px 20px rgba(139, 92, 246, 0.3)",
                    border: "4px solid #fff"
                  }}>
                    {playerName.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ 
                    textAlign: "center",
                    fontWeight: "600", 
                    color: "#8B5CF6",
                    fontSize: "1.1rem"
                  }}>
                    You
                  </div>
                </div>
              )}

              {/* Other players in circle */}
              {participants
                .filter(p => p !== playerName)
                .map((participant, index) => {
                  const position = calculatePosition(index, participants.length - 1, 180);
                  return (
                    <div
                      key={index}
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
                        transition: "all 0.3s ease"
                      }}
                    >
                      <div style={{
                        background: getAvatarColor(index),
                        color: "#fff",
                        width: 60,
                        height: 60,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 8px auto",
                        fontWeight: "700",
                        fontSize: "1.2rem",
                        boxShadow: "0 6px 16px rgba(0,0,0,0.15)",
                        border: "3px solid #fff"
                      }}>
                        {participant.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ 
                        textAlign: "center",
                        fontWeight: "600", 
                        color: "#374151",
                        fontSize: "0.9rem",
                        maxWidth: "80px",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap"
                      }}>
                        {participant}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Status Message */}
        <div style={{
          background: "#F3F4F6",
          border: "3px solid #8B5CF6",
          borderRadius: 20,
          padding: 24,
          textAlign: "center",
          marginBottom: 32
        }}>
          <h3 style={{ 
            margin: "0 0 12px 0", 
            color: "#374151",
            fontSize: "1.3rem",
            fontWeight: "600"
          }}>
            Waiting for Host to Start
          </h3>
          <p style={{ 
            margin: 0, 
            color: "#6B7280",
            fontSize: "1rem"
          }}>
            The quiz will begin automatically when the host starts the session.
          </p>
        </div>

        {/* Leave Button */}
        <div style={{ textAlign: "center" }}>
          <button
            onClick={() => navigate("/")}
            style={{
              padding: "14px 28px",
              borderRadius: 16,
              border: "2px solid #8B5CF6",
              background: "#fff",
              color: "#8B5CF6",
              fontWeight: "600",
              cursor: "pointer",
              fontSize: "1rem",
              transition: "all 0.2s ease",
              boxShadow: "0 4px 12px rgba(139, 92, 246, 0.2)"
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "#8B5CF6";
              e.target.style.color = "#fff";
              e.target.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "#fff";
              e.target.style.color = "#8B5CF6";
              e.target.style.transform = "translateY(0)";
            }}
          >
            Leave Session
          </button>
        </div>
      </div>
    </div>
  );
}



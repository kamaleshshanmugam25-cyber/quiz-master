import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl, wsUrl } from "../config";
import axios from "axios";
import ReactEmojiButton from "../components/ReactEmojiButton";

export default function Lobby() {
  const { sessionCode } = useParams();
  const normalizedSessionCode = String(sessionCode || "").trim().toUpperCase();
  const navigate = useNavigate();
  const [participants, setParticipants] = useState([]);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ws, setWs] = useState(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [playerName, setPlayerName] = useState(() => {
    // Get playerName specific to this session to prevent conflicts
    const sessionPlayerName = sessionStorage.getItem(`playerName_${normalizedSessionCode}`);
    const globalPlayerName = sessionStorage.getItem("playerName");
    console.log("Lobby - Session-specific playerName:", sessionPlayerName);
    console.log("Lobby - Global playerName:", globalPlayerName);
    return sessionPlayerName || globalPlayerName;
  });
  
  // Debug logging to check playerName value
  console.log("Lobby - playerName from state:", playerName);
  console.log("Lobby - sessionCode:", sessionCode);
  console.log("Lobby - normalizedSessionCode:", normalizedSessionCode);

  // Log initial playerName when component mounts
  useEffect(() => {
    console.log("Lobby - Component mounted with playerName:", playerName);
    console.log("Lobby - sessionStorage playerName:", sessionStorage.getItem("playerName"));
  }, []);

  // Monitor localStorage changes for playerName
  useEffect(() => {
    const checkPlayerName = () => {
      const sessionPlayerName = sessionStorage.getItem(`playerName_${normalizedSessionCode}`);
      const globalPlayerName = sessionStorage.getItem("playerName");
      console.log("Lobby - Checking sessionStorage, session-specific:", sessionPlayerName, "global:", globalPlayerName, "state:", playerName);
      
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

  // Cross-tab communication for single-tab restriction
  useEffect(() => {
    if (!playerName) return;

    // Generate unique tab ID for this session
    const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const sessionKey = `active_session_${normalizedSessionCode}_${playerName}`;
    
    // Set this tab as the active session
    localStorage.setItem(sessionKey, tabId);
    
    // Listen for other tabs trying to take over this session
    const handleStorageChange = (e) => {
      if (e.key === sessionKey && e.newValue && e.newValue !== tabId) {
        console.log("Another tab has taken over this session. Logging out...");
        // Close WebSocket and redirect to home
        if (ws) {
          ws.close();
        }
        navigate('/');
      }
    };

    // Listen for storage changes
    window.addEventListener('storage', handleStorageChange);
    
    // Cleanup on unmount
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      // Remove this tab's session if it's still active
      if (localStorage.getItem(sessionKey) === tabId) {
        localStorage.removeItem(sessionKey);
      }
    };
  }, [playerName, normalizedSessionCode, ws, navigate]);

  useEffect(() => {
    // Guard 1: require playerName to exist for this session
    if (!playerName || String(playerName).trim() === "") {
      navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
      return;
    }

    // Guard 2: require per-session device token from join flow
    try {
      const tokenKey = `joined_token_${normalizedSessionCode}`;
      const token = localStorage.getItem(tokenKey);
      if (!token) {
        navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
        return;
      }
    } catch {}

    const connectWebSocket = () => {
      const wsAddress = wsUrl(`ws/quiz/${normalizedSessionCode}/`);
      const websocket = new WebSocket(wsAddress);

      websocket.onopen = () => {
        // Safety: never join without a valid playerName
        if (!playerName || String(playerName).trim() === "") {
          websocket.close();
          navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
          return;
        }
        console.log("Lobby - WebSocket connected, joining with playerName:", playerName);
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName,
          avatar_id: selectedAvatar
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
          // Convert usernames to participant objects with default avatar_id
          const participantObjects = data.participants.map(username => ({
            username,
            avatar_id: 0 // Default avatar for WebSocket updates
          }));
          setParticipants(participantObjects);
        } else if (data.type === 'quiz_started') {
          navigate(`/answer/${normalizedSessionCode}`);
        } else if (data.type === 'question_ended') {
          // Quiz ended - stay on lobby, audience display will handle the transition
          // No navigation needed as audience display will show correct answer then leaderboard
        } else if (data.type === 'quiz_ended') {
          navigate(`/result/${normalizedSessionCode}`);
        } else if (data.type === 'join_denied') {
          console.log("Join denied in Lobby:", data.message);
          navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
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
        const response = await axios.get(apiUrl(`api/session/${normalizedSessionCode}/`));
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
        const response = await axios.get(apiUrl(`api/session/${normalizedSessionCode}/participants/`));
        console.log("Lobby - API participants response:", response.data);
        // Store full participant objects instead of just usernames
        setParticipants(response.data);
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
  }, [normalizedSessionCode, playerName, navigate]);

  // Persist current participants to sessionStorage for this session and a generic key
  useEffect(() => {
    try {
      const usernames = (participants || []).map(p => String(p.username));
      const perSessionKey = `participants_${String(normalizedSessionCode || "")}`;
      try { window.sessionStorage.setItem(perSessionKey, JSON.stringify(usernames)); } catch {}
      try { window.sessionStorage.setItem('participants', JSON.stringify(usernames)); } catch {}
    } catch {}
  }, [participants, normalizedSessionCode]);

  // Intercept browser back and show custom confirmation modal
  useEffect(() => {
    const handlePopState = () => {
      // Immediately push the state forward to prevent navigation and show modal
      window.history.pushState(null, document.title, window.location.href);
      setShowLeaveConfirm(true);
    };

    // Prime history so the first back press triggers popstate
    window.history.pushState(null, document.title, window.location.href);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleLeaveSession = async () => {
    try {
      // Send leave action via WebSocket first
      if (ws) {
        ws.send(JSON.stringify({
          action: 'leave',
          username: playerName
        }));
      }
      
      // Call API to remove participant from database
      await axios.post(apiUrl(`api/leave/${normalizedSessionCode}/`), {
        username: playerName
      });
      
      // Navigate to home page
      navigate("/");
    } catch (error) {
      console.error("Failed to leave session:", error);
      // Still navigate even if API call fails
      navigate("/");
    }
  };

  const handleLeaveClick = () => {
    setShowLeaveConfirm(true);
  };

  // Handle emoji reaction selection
  const handleEmojiReaction = (emojiData) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket not connected, cannot send emoji reaction");
      return;
    }

    try {
      // Send emoji reaction via WebSocket
      ws.send(JSON.stringify({
        action: 'emoji_reaction',
        emoji: emojiData.value,
        emoji_display: emojiData.emoji,
        username: playerName,
        session_code: normalizedSessionCode
      }));
      
      console.log("Sent emoji reaction:", emojiData);
    } catch (error) {
      console.error("Failed to send emoji reaction:", error);
    }
  };

  // Calculate positions for other players: evenly spaced circle with seeded rotation
  const calculateRandomPosition = (index, total) => {
    if (total <= 0) return { x: 0, y: 0 };

    // Seeded rotation to look random but stable per session
    const seed = Array.from(String(normalizedSessionCode || "")).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rotation = ((Math.sin(seed) + 1) / 2) * 2 * Math.PI; // 0..2π

    // Even spacing by index around the circle
    const angle = (index * (2 * Math.PI) / total) + rotation;

    // Fixed radius tuned to avoid center and edges
    const radius = 165;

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

// Avatar options - 10 different human-style 3D avatars (enhanced for professional look)
  const avatarOptions = [
    { 
      id: 0, 
      name: "Classic", 
      color: "#FF6B6B", 
      style: "classic",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Face with 3D shading */}
          <defs>
            <radialGradient id="faceGradient0" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient0" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#A0522D"/>
              <stop offset="100%" stopColor="#8B4513"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient0)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with volume */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="url(#hairGradient0)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="none" stroke="#654321" strokeWidth="0.5"/>
          {/* Eyes with depth */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#654321" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#654321" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with 3D effect */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#4A90E2"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#357ABD" strokeWidth="1"/>
          {/* Shirt collar */}
          <path d="M40 70 Q50 68 60 70" stroke="#357ABD" strokeWidth="2" fill="none"/>
        </svg>
      )
    },
    { 
      id: 1, 
      name: "Modern", 
      color: "#4ECDC4", 
      style: "modern",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient1" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient1" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#34495E"/>
              <stop offset="100%" stopColor="#2C3E50"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient1)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with modern cut */}
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="url(#hairGradient1)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Modern glasses */}
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with modern shirt */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1"/>
          {/* Shirt pattern */}
          <path d="M40 75 Q50 73 60 75" stroke="#C0392B" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#C0392B" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 2, 
      name: "Elegant", 
      color: "#45B7D1", 
      style: "elegant",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient2" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient2" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#9B59B6"/>
              <stop offset="100%" stopColor="#8E44AD"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient2)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with elegant style */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient2)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#7D3C98" strokeWidth="0.5"/>
          {/* Hair accessory */}
          <circle cx="50" cy="25" r="3" fill="#F1C40F"/>
          <circle cx="50" cy="25" r="3" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          {/* Eyes with elegance */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Eyelashes */}
          <path d="M38 35 L40 37 L42 35" stroke="#000" strokeWidth="1"/>
          <path d="M56 35 L58 37 L60 35" stroke="#000" strokeWidth="1"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#8E44AD" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#8E44AD" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with elegant dress */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#3498DB"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2980B9" strokeWidth="1"/>
          {/* Dress details */}
          <path d="M40 75 Q50 73 60 75" stroke="#2980B9" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#2980B9" strokeWidth="1" fill="none"/>
          <path d="M40 85 Q50 83 60 85" stroke="#2980B9" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 3, 
      name: "Bold", 
      color: "#96CEB4", 
      style: "bold",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient3" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient3" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#E67E22"/>
              <stop offset="100%" stopColor="#D35400"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient3)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with bold style */}
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient3)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#BA4A00" strokeWidth="0.5"/>
          {/* Beard */}
          <path d="M35 55 Q50 65 65 55" fill="url(#hairGradient3)"/>
          <path d="M35 55 Q50 65 65 55" fill="none" stroke="#BA4A00" strokeWidth="0.5"/>
          {/* Eyes with intensity */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#E67E22" strokeWidth="2"/>
          <path d="M54 35 Q58 33 62 35" stroke="#E67E22" strokeWidth="2"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with bold shirt */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#27AE60"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#1E8449" strokeWidth="1"/>
          {/* Shirt pattern */}
          <path d="M40 75 Q50 73 60 75" stroke="#1E8449" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#1E8449" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 4, 
      name: "Vibrant", 
      color: "#FFEAA7", 
      style: "vibrant",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient4" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient4" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#F39C12"/>
              <stop offset="100%" stopColor="#E67E22"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient4)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with vibrant highlights */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient4)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          {/* Hair highlights */}
          <path d="M30 25 Q50 30 70 25" stroke="#F1C40F" strokeWidth="3"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Glasses */}
          <circle cx="42" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with vibrant shirt */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1"/>
          {/* Shirt pattern */}
          <path d="M40 75 Q50 73 60 75" stroke="#C0392B" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#C0392B" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 5, 
      name: "Sophisticated", 
      color: "#DDA0DD", 
      style: "sophisticated",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient5" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient5" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#34495E"/>
              <stop offset="100%" stopColor="#2C3E50"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient5)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with sophisticated style */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient5)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          {/* Hat */}
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="#2C3E50"/>
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Monocle */}
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="66" y1="40" x2="70" y2="40" stroke="#34495E" strokeWidth="2"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Mustache */}
          <path d="M40 50 Q50 52 60 50" fill="#2C3E50"/>
          {/* Body with sophisticated suit */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8E44AD"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#7D3C98" strokeWidth="1"/>
          {/* Suit details */}
          <path d="M40 75 Q50 73 60 75" stroke="#7D3C98" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#7D3C98" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 6, 
      name: "Dynamic", 
      color: "#98D8C8", 
      style: "dynamic",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient6" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient6" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#16A085"/>
              <stop offset="100%" stopColor="#138D75"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient6)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with dynamic spikes */}
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient6)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#0E6655" strokeWidth="0.5"/>
          {/* Hair spikes */}
          <path d="M30 20 L35 15 L40 20" fill="url(#hairGradient6)"/>
          <path d="M45 18 L50 13 L55 18" fill="url(#hairGradient6)"/>
          <path d="M60 20 L65 15 L70 20" fill="url(#hairGradient6)"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Sunglasses */}
          <rect x="38" y="35" width="8" height="4" rx="2" fill="#000"/>
          <rect x="54" y="35" width="8" height="4" rx="2" fill="#000"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#16A085" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#16A085" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with dynamic shirt */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#1ABC9C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#16A085" strokeWidth="1"/>
          {/* Shirt pattern */}
          <path d="M40 75 Q50 73 60 75" stroke="#16A085" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#16A085" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 7, 
      name: "Creative", 
      color: "#F7DC6F", 
      style: "creative",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient7" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient7" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#F39C12"/>
              <stop offset="100%" stopColor="#E67E22"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient7)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with creative elements */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient7)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          {/* Paintbrush in hair */}
          <line x1="45" y1="20" x2="55" y2="15" stroke="#8B4513" strokeWidth="2"/>
          <path d="M55 15 L60 10 L58 8 L53 13" fill="#8B4513"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Paint palette */}
          <circle cx="50" cy="55" r="8" fill="#E74C3C"/>
          <circle cx="45" cy="50" r="3" fill="#F1C40F"/>
          <circle cx="55" cy="50" r="3" fill="#3498DB"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with creative shirt */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#F39C12"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#D68910" strokeWidth="1"/>
          {/* Shirt pattern */}
          <path d="M40 75 Q50 73 60 75" stroke="#D68910" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#D68910" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 8, 
      name: "Adventurous", 
      color: "#BB8FCE", 
      style: "adventurous",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient8" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient8" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#8B4513"/>
              <stop offset="100%" stopColor="#654321"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient8)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with adventurous style */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient8)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#654321" strokeWidth="0.5"/>
          {/* Bandana */}
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="#E74C3C"/>
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="none" stroke="#C0392B" strokeWidth="0.5"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#8B4513" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#8B4513" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Scarf */}
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="#3498DB"/>
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="none" stroke="#2980B9" strokeWidth="0.5"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with adventurous gear */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8B4513"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#654321" strokeWidth="1"/>
          {/* Gear details */}
          <path d="M40 75 Q50 73 60 75" stroke="#654321" strokeWidth="1" fill="none"/>
          <path d="M40 80 Q50 78 60 80" stroke="#654321" strokeWidth="1" fill="none"/>
        </svg>
      )
    },
    { 
      id: 9, 
      name: "Professional", 
      color: "#85C1E9", 
      style: "professional",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Face with 3D shading */}
          <defs>
            <radialGradient id="faceGradient9" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC"/>
              <stop offset="100%" stopColor="#FFDBB4"/>
            </radialGradient>
            <radialGradient id="hairGradient9" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#2C3E50"/>
              <stop offset="100%" stopColor="#1B2631"/>
            </radialGradient>
          </defs>
          {/* Face */}
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient9)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          {/* Hair with professional style */}
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient9)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          {/* Eyes */}
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          {/* Glasses */}
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2"/>
          {/* Eyebrows */}
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          {/* Nose */}
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          {/* Smile */}
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          {/* Body with professional suit */}
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#34495E"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2C3E50" strokeWidth="1"/>
          {/* Suit details */}
          <rect x="40" y="70" width="20" height="15" fill="#ECF0F1"/>
          <rect x="40" y="70" width="20" height="15" fill="none" stroke="#BDC3C7" strokeWidth="0.5"/>
          {/* Tie */}
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="#E74C3C"/>
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="none" stroke="#C0392B" strokeWidth="0.5"/>
        </svg>
      )
    }
  ];
  
  const [selectedAvatar, setSelectedAvatar] = useState(() => {
    // Get avatar specific to this session
    const sessionAvatar = sessionStorage.getItem(`selectedAvatar_${normalizedSessionCode}`);
    const globalAvatar = sessionStorage.getItem("selectedAvatar");
    return parseInt(sessionAvatar || globalAvatar || "0");
  });

  // UI state for profile dropdown and avatar modal
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  // Temporary avatar selection while modal is open
  const [pendingAvatar, setPendingAvatar] = useState(null);

  // Handle avatar update (kept for backward compatibility; now unused)
  const updateAvatar = (newAvatarId) => {
    setPendingAvatar(newAvatarId);
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showProfileDropdown && !event.target.closest('[data-profile-section]')) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);

  // Close modal when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showAvatarModal && !event.target.closest('[data-avatar-modal]')) {
        setShowAvatarModal(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAvatarModal]);

  // Close modal with ESC key
  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === 'Escape') {
        setShowAvatarModal(false);
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener('keydown', handleEscKey);
    return () => {
      document.removeEventListener('keydown', handleEscKey);
    };
  }, []);

  // Render avatar option for the modal
  const renderAvatarOption = (avatar) => {
    const isSelected = selectedAvatar === avatar.id;
    return (
      <div
        key={avatar.id}
        onClick={() => updateAvatar(avatar.id)}
        style={{
          width: "80px",
          height: "80px",
          borderRadius: "50%",
          background: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          border: isSelected ? "4px solid #8B5CF6" : "3px solid #E5E7EB",
          transition: "all 0.2s ease",
          transform: isSelected ? "scale(1.1)" : "scale(1)",
          boxShadow: isSelected ? "0 4px 12px rgba(139, 92, 246, 0.3)" : "0 2px 8px rgba(0,0,0,0.1)",
          overflow: "hidden"
        }}
        onMouseEnter={(e) => {
          if (!isSelected) {
            e.target.style.transform = "scale(1.05)";
            e.target.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
          }
        }}
        onMouseLeave={(e) => {
          if (!isSelected) {
            e.target.style.transform = isSelected ? "scale(1.1)" : "scale(1)";
            e.target.style.boxShadow = isSelected ? "0 4px 12px rgba(139, 92, 246, 0.3)" : "0 2px 8px rgba(0,0,0,0.1)";
          }
        }}
      >
        <div style={{
          width: "60px",
          height: "60px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}>
          {avatar.svg}
        </div>
      </div>
    );
  };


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
        {/* Header with Profile */}
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "flex-start", 
          marginBottom: 40,
          position: "relative"
        }}>
          <div style={{ textAlign: "left", flex: 1 }}>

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

          {/* Profile Section - Top Right */}
          <div 
            data-profile-section
            style={{ 
              position: "relative",
              marginLeft: "20px"
            }}
          >
            <div
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 16px",
                background: "#F8FAFC",
                borderRadius: "12px",
                border: "2px solid #E2E8F0",
                cursor: "pointer",
                transition: "all 0.2s ease",
                minWidth: "140px"
              }}
              onMouseEnter={(e) => {
                e.target.style.background = "#F1F5F9";
                e.target.style.borderColor = "#CBD5E1";
              }}
              onMouseLeave={(e) => {
                e.target.style.background = "#F8FAFC";
                e.target.style.borderColor = "#E2E8F0";
              }}
            >
              {/* User Avatar */}
              <div style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid #fff",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                overflow: "hidden"
              }}>
                <div style={{
                  width: "32px",
                  height: "32px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  {avatarOptions[selectedAvatar]?.svg}
                </div>
              </div>
              
              {/* Username */}
              <div style={{ flex: 1 }}>
                <div style={{
                  fontWeight: "600",
                  color: "#374151",
                  fontSize: "14px",
                  lineHeight: "1.2"
                }}>
                  {playerName}
                </div>
                <div style={{
                  color: "#6B7280",
                  fontSize: "12px",
                  lineHeight: "1.2"
                }}>
                  {avatarOptions[selectedAvatar]?.name || "Classic"}
                </div>
              </div>

              {/* Dropdown Arrow */}
              <div style={{
                color: "#6B7280",
                fontSize: "12px",
                transition: "transform 0.2s ease",
                transform: showProfileDropdown ? "rotate(180deg)" : "rotate(0deg)"
              }}>
                ▼
              </div>
            </div>

            {/* Profile Dropdown */}
            {showProfileDropdown && (
              <div style={{
                position: "absolute",
                top: "100%",
                right: 0,
                marginTop: "8px",
                background: "#fff",
                borderRadius: "12px",
                border: "2px solid #E2E8F0",
                boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
                zIndex: 1000,
                minWidth: "160px",
                overflow: "hidden"
              }}>
                <button
                  onClick={() => { setPendingAvatar(selectedAvatar); setShowAvatarModal(true); }}
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    border: "none",
                    background: "none",
                    textAlign: "left",
                    cursor: "pointer",
                    fontSize: "14px",
                    fontWeight: "500",
                    color: "#374151",
                    transition: "background 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = "#F8FAFC";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = "none";
                  }}
                >
                  ✏️ Edit Avatar
                </button>
              </div>
            )}
          </div>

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
                    background: "#fff",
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
                    border: "4px solid #fff",
                    overflow: "hidden"
                  }}>
                    <div style={{
                      width: "60px",
                      height: "60px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}>
                      {avatarOptions[selectedAvatar]?.svg}
                    </div>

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

              {/* Other players in random positions */}
              {participants
                .filter(p => p.username !== playerName)
                .map((participant, index) => {
                  const position = calculateRandomPosition(index, participants.length - 1);
                  const participantAvatarId = participant.avatar_id || 0;
                  return (
                    <div
                      key={index}
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
                        transition: "all 0.5s ease",
                        zIndex: 5
                      }}
                    >
                      <div style={{
                        background: "#fff",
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
                        border: "3px solid #fff",
                        position: "relative",
                        zIndex: 6,
                        overflow: "hidden"
                      }}>
                        <div style={{
                          width: "50px",
                          height: "50px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>
                          {avatarOptions[participantAvatarId]?.svg}
                        </div>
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
                        {participant.username}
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

        {/* Emoji Reactions Button */}
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <ReactEmojiButton 
            onEmojiSelect={handleEmojiReaction}
            disabled={!ws || ws.readyState !== WebSocket.OPEN}
          />
        </div>

        {/* Leave Button */}
        <div style={{ textAlign: "center" }}>
          <button
            onClick={handleLeaveClick}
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

        {/* Leave confirmation modal */}
        {showLeaveConfirm && (
          <div style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999
          }}>
            <div style={{
              background: "#2d2d2d",
              color: "#fff",
              width: 420,
              maxWidth: "90%",
              borderRadius: 8,
              boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
              border: "1px solid rgba(255,255,255,0.08)"
            }}>
              <div style={{ padding: 20, borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Leave site?</h3>
              </div>
              <div style={{ padding: 20 }}>
                <p style={{ margin: 0, color: "#ddd" }}>Are you sure about leaving the page?</p>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", padding: 16, background: "rgba(0,0,0,0.2)", borderTop: "1px solid rgba(255,255,255,0.08)", borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}>
                <button
                  onClick={handleLeaveSession}
                  style={{
                    background: "#1e6bd6",
                    color: "#fff",
                    border: "none",
                    padding: "8px 16px",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontWeight: 600
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.filter = "brightness(1.1)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.filter = "none"; }}
                >
                  Leave
                </button>
                <button
                  onClick={() => setShowLeaveConfirm(false)}
                  style={{
                    background: "#616161",
                    color: "#fff",
                    border: "none",
                    padding: "8px 16px",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontWeight: 600
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.filter = "brightness(1.1)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.filter = "none"; }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
         {/* Avatar Customization Modal */}
        {showAvatarModal && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            padding: "20px"
          }}>
            <div 
              data-avatar-modal
              style={{
                background: "#fff",
                borderRadius: "20px",
                padding: "32px",
                maxWidth: "500px",
                width: "100%",
                maxHeight: "80vh",
                overflow: "auto",
                boxShadow: "0 20px 40px rgba(0,0,0,0.3)"
              }}
            >
              {/* Modal Header */}
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "24px"
              }}>
                <h2 style={{
                  margin: 0,
                  color: "#374151",
                  fontSize: "1.5rem",
                  fontWeight: "600"
                }}>
                  Customize Your Avatar
                </h2>
                <button
                  onClick={() => setShowAvatarModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: "24px",
                    cursor: "pointer",
                    color: "#6B7280",
                    padding: "4px",
                    borderRadius: "50%",
                    width: "32px",
                    height: "32px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = "#F3F4F6";
                    e.target.style.color = "#374151";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = "none";
                    e.target.style.color = "#6B7280";
                  }}
                >
                  ×
                </button>
              </div>

              {/* Current Avatar Preview */}
              <div style={{
                textAlign: "center",
                marginBottom: "24px",
                padding: "24px",
                background: "#F8FAFC",
                borderRadius: "16px",
                border: "2px solid #E2E8F0"
              }}>
                <h3 style={{
                  margin: "0 0 16px 0",
                  color: "#374151",
                  fontSize: "1.1rem",
                  fontWeight: "600"
                }}>
                  Current Avatar
                </h3>
                <div style={{
                  width: "100px",
                  height: "100px",
                  borderRadius: "50%",
                  background: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 12px auto",
                  border: "4px solid #fff",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.15)",
                  overflow: "hidden"
                }}>
                  <div style={{
                    width: "80px",
                    height: "80px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}>
                    {avatarOptions[pendingAvatar ?? selectedAvatar]?.svg}
                  </div>
                </div>
                <div style={{
                  color: "#6B7280",
                  fontSize: "1rem",
                  fontWeight: "500"
                }}>
                  {avatarOptions[pendingAvatar ?? selectedAvatar]?.name || "Classic"}
                </div>
              </div>

              {/* Avatar Selection Grid */}
              <div style={{
                marginBottom: "24px"
              }}>
                <h3 style={{
                  margin: "0 0 16px 0",
                  color: "#374151",
                  fontSize: "1.1rem",
                  fontWeight: "600"
                }}>
                  Choose New Avatar
                </h3>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, 1fr)",
                  gap: "16px"
                }}>
                  {avatarOptions.map((avatar) => {
                    const isSelected = (pendingAvatar ?? selectedAvatar) === avatar.id;
                    return (
                      <div
                        key={avatar.id}
                        onClick={() => setPendingAvatar(avatar.id)}
                        style={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "50%",
                          background: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          border: isSelected ? "4px solid #8B5CF6" : "3px solid #E5E7EB",
                          transition: "all 0.2s ease",
                          transform: isSelected ? "scale(1.1)" : "scale(1)",
                          boxShadow: isSelected ? "0 4px 12px rgba(139, 92, 246, 0.3)" : "0 2px 8px rgba(0,0,0,0.1)",
                          overflow: "hidden"
                        }}
                      >
                        <div style={{
                          width: "60px",
                          height: "60px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>
                          {avatar.svg}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end"
              }}>
                <button
                  onClick={() => setShowAvatarModal(false)}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "8px",
                    border: "2px solid #E2E8F0",
                    background: "#fff",
                    color: "#6B7280",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "14px",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = "#F8FAFC";
                    e.target.style.borderColor = "#CBD5E1";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = "#fff";
                    e.target.style.borderColor = "#E2E8F0";
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const finalId = (pendingAvatar ?? selectedAvatar);
                    setSelectedAvatar(finalId);
                    sessionStorage.setItem("selectedAvatar", finalId.toString());
                    sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, finalId.toString());
                    setShowAvatarModal(false);
                  }}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#8B5CF6",
                    color: "#fff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "14px",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = "#7C3AED";
                    e.target.style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = "#8B5CF6";
                    e.target.style.transform = "translateY(0)";
                  }}
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
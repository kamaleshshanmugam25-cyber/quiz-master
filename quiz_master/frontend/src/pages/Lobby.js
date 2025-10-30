import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl, wsUrl } from "../config";
import axios from "axios";
import ReactEmojiButton from "../components/ReactEmojiButton";
import { useProfile } from "../context/ProfileContext";
import { AVATARS } from "../assets/Avatar";

export default function Lobby() {
  const { sessionCode } = useParams();
  const normalizedSessionCode = String(sessionCode || "").trim().toUpperCase();
  const navigate = useNavigate();
  const profile = useProfile();
  const avatarVersion = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
    const checkIfValidSessionPair = (sessionCode, username) => {
    try {
      // Check for stored session pair
      const sessionPairKey = `joined_session_${sessionCode}_${username}`;
      const sessionPairData = localStorage.getItem(sessionPairKey);
      if (sessionPairData) {
        return true;
      }
      
      // Fallback: check sessionStorage for active sessions
      const sessionStorageKey = `playerName_${sessionCode}`;
      const storedUsername = sessionStorage.getItem(sessionStorageKey);
      return storedUsername === username;
    } catch {
      return false;
    }
  };
  const [participants, setParticipants] = useState([]);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ws, setWs] = useState(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [playerName, setPlayerName] = useState(() => {
    const sessionPlayerName = sessionStorage.getItem(`playerName_${normalizedSessionCode}`);
    const globalPlayerName = sessionStorage.getItem("playerName");
    console.log("Lobby - Session-specific playerName:", sessionPlayerName);
    console.log("Lobby - Global playerName:", globalPlayerName);
    return sessionPlayerName || globalPlayerName;
  });
  
  console.log("Lobby - playerName from state:", playerName);
  console.log("Lobby - sessionCode:", sessionCode);
  console.log("Lobby - normalizedSessionCode:", normalizedSessionCode);

  useEffect(() => {
    console.log("Lobby - Component mounted with playerName:", playerName);
    console.log("Lobby - sessionStorage playerName:", sessionStorage.getItem("playerName"));
  }, []);

  useEffect(() => {
    const checkPlayerName = () => {
      const sessionPlayerName = sessionStorage.getItem(`playerName_${normalizedSessionCode}`);
      const globalPlayerName = sessionStorage.getItem("playerName");
      console.log("Lobby - Checking sessionStorage, session-specific:", sessionPlayerName, "global:", globalPlayerName, "state:", playerName);
      
      if (!playerName && (sessionPlayerName || globalPlayerName)) {
        const newPlayerName = sessionPlayerName || globalPlayerName;
        console.log("Lobby - Setting initial playerName to:", newPlayerName);
        setPlayerName(newPlayerName);
      } else if (playerName && sessionPlayerName && sessionPlayerName !== playerName) {
        console.log("Lobby - WARNING: Session localStorage changed from", playerName, "to", sessionPlayerName, "- NOT updating to prevent overwrite");
      }
    };

    checkPlayerName();
    const interval = setInterval(checkPlayerName, 1000);
    return () => clearInterval(interval);
  }, [playerName, sessionCode]);

  useEffect(() => {
    if (!playerName) return;

    const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const sessionKey = `active_session_${normalizedSessionCode}_${playerName}`;
    
    const writeHeartbeat = () => {
      try {
        const payload = JSON.stringify({ tabId, lastSeen: Date.now() });
        localStorage.setItem(sessionKey, payload);
      } catch {}
    };

    // Initial heartbeat
    writeHeartbeat();

    // Heartbeat interval
    const hb = setInterval(writeHeartbeat, 2000);
    
    const handleStorageChange = (e) => {

       if (e.key === sessionKey && e.newValue) {
        try {
          const incoming = JSON.parse(e.newValue);
          if (incoming && incoming.tabId && incoming.tabId !== tabId) {
            console.log("Another tab has taken over this session. Logging out...");
            if (ws) {
              ws.close();
            }
            navigate('/');
          }
        } catch {}
      }
    };

    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(hb);

      try {
      const current = localStorage.getItem(sessionKey);
      if (current) {
        const parsed = JSON.parse(current);
        if (parsed && parsed.tabId === tabId) {
          localStorage.removeItem(sessionKey);
        }
      }
    } catch {}
    };
  }, [playerName, normalizedSessionCode, ws, navigate]);

  useEffect(() => {
    if (!playerName || String(playerName).trim() === "") {
      navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
      return;
    }

    try {
      const tokenKey = `joined_token_${normalizedSessionCode}`;
      const token = localStorage.getItem(tokenKey);
      if (!token) {
        navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
        return;
      }
    } catch {}
 
    // Guard 3: Check session membership and restore state if needed
    const checkAndRestoreMembership = async () => {
      try {
        const membershipKey = `session_membership_${normalizedSessionCode}_${playerName}`;
        const membershipData = localStorage.getItem(membershipKey);
        
        if (membershipData) {
          const membership = JSON.parse(membershipData);
          // Restore avatar and profile image if available
          if (membership.avatarId !== undefined) {
            setSelectedAvatar(membership.avatarId);
            sessionStorage.setItem("selectedAvatar", membership.avatarId.toString());
            sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, membership.avatarId.toString());
          }
          if (membership.profileImage) {
            setProfileImage(membership.profileImage);
            sessionStorage.setItem("profileImage", membership.profileImage);
            sessionStorage.setItem(`profileImage_${normalizedSessionCode}`, membership.profileImage);
          }
        }
      } catch (error) {
        console.warn("Error restoring session membership data:", error);
      }
    };

    checkAndRestoreMembership();
    const connectWebSocket = () => {
      const wsAddress = wsUrl(`ws/quiz/${normalizedSessionCode}/`);
      const websocket = new WebSocket(wsAddress);

      websocket.onopen = () => {
        if (!playerName || String(playerName).trim() === "") {
          websocket.close();
          navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
          return;
        }
        
        // Check if this is a rejoin attempt
        const sessionPairKey = `joined_session_${normalizedSessionCode}_${playerName}`;
        const sessionPairData = localStorage.getItem(sessionPairKey);
        const isRejoin = !!sessionPairData;
        
        console.log("Lobby - WebSocket connected, joining with playerName:", playerName, "isRejoin:", isRejoin);
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName,
          avatar_id: selectedAvatar,
          is_rejoin: isRejoin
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
          const participantObjects = data.participants.map(username => ({
            username,
            avatar_id: 0
          }));
          setParticipants(participantObjects);
        } else if (data.type === 'quiz_started') {
          navigate(`/answer/${normalizedSessionCode}`);
        } else if (data.type === 'question_ended') {
          // Stay on lobby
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

    const participantInterval = setInterval(async () => {
      try {
        const response = await axios.get(apiUrl(`api/session/${normalizedSessionCode}/participants/`));
        console.log("Lobby - API participants response:", response.data);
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

  useEffect(() => {
    const handlePopState = () => {
      window.history.pushState(null, document.title, window.location.href);
      setShowLeaveConfirm(true);
    };

    window.history.pushState(null, document.title, window.location.href);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleLeaveSession = async () => {
    try {
      if (ws) {
        ws.send(JSON.stringify({
          action: 'leave',
          username: playerName
        }));
      }
      
      await axios.post(apiUrl(`api/leave/${normalizedSessionCode}/`), {
        username: playerName
      });
    
          try {
      // Only remove active session tracking to prevent multiple tabs
      const sessionKey = `active_session_${normalizedSessionCode}_${playerName}`;
      localStorage.removeItem(sessionKey);
      
      // Keep session pair data for rejoining (username+session validation)
      // Keep playerName in localStorage for rejoining
      // Keep selectedAvatar in localStorage for rejoining  
      // Keep profileImage for rejoining
      
      console.log("Left session but preserved data for rejoining:", {
        playerName: playerName,
        sessionCode: normalizedSessionCode,
        sessionPairExists: !!localStorage.getItem(`joined_session_${normalizedSessionCode}_${playerName}`)
      });
    } catch (cleanupError) {
      console.warn("Error cleaning up session data:", cleanupError);
    }
      navigate("/");
    } catch (error) {
      console.error("Failed to leave session:", error);
      navigate("/");
    }
  };

  const handleLeaveClick = () => {
    setShowLeaveConfirm(true);
  };

  const handleEmojiReaction = (emojiData) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket not connected, cannot send emoji reaction");
      return;
    }

    try {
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

  const calculateRandomPosition = (index, total) => {
    if (total <= 0) return { x: 0, y: 0 };

    const seed = Array.from(String(normalizedSessionCode || "")).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rotation = ((Math.sin(seed) + 1) / 2) * 2 * Math.PI;
    const angle = (index * (2 * Math.PI) / total) + rotation;
    const radius = 165;

    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    };
  };

  const avatarColors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
    '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D7BDE2'
  ];

  const avatarOptions = AVATARS.map((avatarPath, index) => ({
    id: index,
    name: `Avatar ${index + 1}`,
    color: avatarColors[index % avatarColors.length],
    style: "default",
    path: avatarPath
  }));
  
  const [selectedAvatar, setSelectedAvatar] = useState(() => profile?.selectedAvatar ?? 0);
  const [profileImage, setProfileImage] = useState(() => profile?.profileImage ?? null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState(null);

  useEffect(() => { setSelectedAvatar(profile?.selectedAvatar ?? 0); }, [profile?.selectedAvatar]);
  useEffect(() => { setProfileImage(profile?.profileImage ?? null); }, [profile?.profileImage]);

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

  const getAvatarColor = (index) => {
    return avatarColors[index % avatarColors.length];
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--admin-bg)" }}>
        <div className="bg-white p-10 rounded-[20px] text-center shadow-[0_20px_40px_rgba(0,0,0,0.1)]">
          <h2 className="m-0 text-[var(--admin-button)] text-2xl font-semibold">Loading...</h2>
        </div>
      </div>
    );
  }

  return (
<div className="min-h-screen p-3 sm:p-4 md:p-6 lg:p-8 xl:p-12" style={{ background: "var(--admin-bg)" }}>
  <div className="max-w-[900px] w-full mx-auto bg-[#fcfcfc] rounded-2xl sm:rounded-3xl p-3 sm:p-4 md:p-6 lg:p-8 xl:p-10 shadow-[0_10px_25px_rgba(0,0,0,0.1)] sm:shadow-[0_20px_40px_rgba(0,0,0,0.15)] flex flex-col gap-3 sm:gap-4 h-[85vh] sm:h-[90vh] max-h-[90vh] sm:max-h-[95vh] overflow-hidden">
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    
    {/* Header with Profile */}
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6 flex-shrink-0" data-profile-section>
      <div className="text-left flex-1 w-full sm:w-auto">
        <h1 className="m-0 mb-2 sm:mb-3 text-[var(--admin-button)] text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold">
          Quiz Lobby
        </h1>
        <p className="m-0 mb-1 sm:mb-2 text-gray-600 font-semibold text-sm sm:text-base md:text-lg break-words">
          Session ID: <strong className="text-[var(--admin-button)]">{sessionCode}</strong>
        </p>
        <p className="m-0 text-[var(--admin-border)] font-bold text-sm sm:text-base md:text-lg break-words">
          Welcome, <strong className="text-[var(--admin-button)]">{playerName}</strong>!
        </p>
      </div>

      {/* Profile Section */}
      <div className="relative w-full sm:w-auto">
        <div
          onClick={() => setShowProfileDropdown(!showProfileDropdown)}
          className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 bg-slate-50 rounded-lg sm:rounded-xl border-2 border-slate-200 cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 w-full sm:min-w-[140px] md:min-w-[160px]"
        >
          {/* User Avatar */}
          <div className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 rounded-full bg-white flex items-center justify-center border-2 border-white shadow-md overflow-hidden flex-shrink-0">
            {profileImage ? (
              <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 flex items-center justify-center">
                <img 
                  src={`${process.env.PUBLIC_URL}${AVATARS[(selectedAvatar || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                  alt="avatar" 
                  className="w-full h-full object-contain" 
                />
              </div>
            )}
          </div>
          
          {/* Username */}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-700 text-xs sm:text-sm leading-tight truncate">
              {playerName}
            </div>
            <div className="text-gray-500 text-xs leading-tight truncate">
              {avatarOptions[selectedAvatar]?.name || "Classic"}
            </div>
          </div>

          {/* Dropdown Arrow */}
          <div className={`text-gray-500 text-xs transition-transform duration-200 flex-shrink-0 ${showProfileDropdown ? 'rotate-180' : 'rotate-0'}`}>
            ▼
          </div>
        </div>

        {/* Profile Dropdown */}
        {showProfileDropdown && (
          <div className="absolute top-full right-0 mt-1 sm:mt-2 bg-white rounded-lg sm:rounded-xl border-2 border-slate-200 shadow-xl z-[1000] w-full sm:w-auto min-w-[140px] overflow-hidden">
            <button
              onClick={() => { setPendingAvatar(selectedAvatar); setShowAvatarModal(true); }}
              className="w-full px-3 sm:px-4 py-2 sm:py-3 border-none bg-transparent text-left cursor-pointer text-xs sm:text-sm font-medium text-gray-700 transition-colors hover:bg-slate-50"
            >
              ✏️ Edit Avatar
            </button>
          </div>
        )}
      </div>
    </div>

    {/* Participants Circle */}
    <div className="w-full border-2 sm:border-3 border-gray-100 rounded-xl sm:rounded-2xl lg:rounded-3xl p-3 sm:p-4 md:p-6 lg:p-8 xl:p-10 bg-[#FAFAFA] flex-1 min-h-0 flex flex-col">
      <h2 className="m-0 mb-3 sm:mb-4 md:mb-6 lg:mb-8 text-gray-700 text-center text-lg sm:text-xl md:text-2xl font-semibold">
        Players ({participants.length})
      </h2>
      
      {participants.length === 0 ? (
        <div className="text-center py-6 sm:py-8 md:py-10 lg:py-12 text-gray-400 text-sm sm:text-base md:text-lg lg:text-xl flex-1 flex items-center justify-center">
          Waiting for players to join...
        </div>
      ) : (
        <div className="relative w-full flex-1 flex items-center justify-center min-h-[120px] sm:min-h-[150px] md:min-h-[180px] lg:min-h-[220px] xl:min-h-[260px]">
          {/* Center "You" player */}
          {playerName && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="bg-white w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 lg:w-12 lg:h-12 xl:w-14 xl:h-14 rounded-full flex items-center justify-center mx-auto mb-2 sm:mb-3 font-bold shadow-[0_6px_15px_rgba(139,92,246,0.3)] sm:shadow-[0_8px_20px_rgba(139,92,246,0.3)] border-3 sm:border-4 border-white overflow-hidden">
                {profileImage ? (
                  <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 xl:w-9 xl:h-9 flex items-center justify-center">
                    <img 
                      src={`${process.env.PUBLIC_URL}${AVATARS[(selectedAvatar || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                      alt="avatar" 
                      className="w-full h-full object-contain" 
                    />
                  </div>
                )}
              </div>
              <div className="text-center font-bold text-[var(--admin-button)] text-sm sm:text-base md:text-lg">
                You
              </div>
            </div>
          )}

          {/* Other players */}
          {participants
            .filter(p => p.username !== playerName)
            .map((participant, index) => {
              const position = calculateRandomPosition(index, participants.length - 1);
              const participantAvatarId = participant.avatar_id || 0;
              return (
                <div
                  key={index}
                  className="absolute top-1/2 left-1/2 transition-all duration-500 z-20"
                  style={{
                    transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`
                  }}
                >
                  <div className="bg-white w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center mx-auto mb-1 sm:mb-2 font-bold shadow-sm sm:shadow-md border-2 sm:border-3 border-white relative overflow-hidden">
                    <div className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 flex items-center justify-center">
                      <img 
                        src={`${process.env.PUBLIC_URL}${AVATARS[(participantAvatarId || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                        alt="avatar" 
                        className="w-full h-full object-contain" 
                      />
                    </div>
                  </div>
                  <div className="text-center font-semibold text-gray-700 text-xs sm:text-sm md:text-base max-w-[60px] sm:max-w-[70px] md:max-w-[80px] overflow-hidden text-ellipsis whitespace-nowrap">
                    {participant.username}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>

    {/* Status Message */}
    <div className="bg-gray-100 border-2 sm:border-3 rounded-[16px] sm:rounded-[20px] h-16 sm:h-20 px-3 sm:px-4 py-2 sm:py-3 text-center flex-shrink-0" style={{ borderColor: "var(--admin-button)" }}>
      <h3 className="m-0 mb-1 sm:mb-2 text-gray-700 text-xs sm:text-sm md:text-base lg:text-lg font-semibold">
        Waiting for Host to Start
      </h3>
      <p className="m-0 text-gray-600 text-xs sm:text-sm md:text-base leading-tight">
        The quiz will begin automatically when the host starts the session.
      </p>
    </div>

    {/* Emoji Reactions Button */}
    <div className="text-center z-30 flex-shrink-0">
      <ReactEmojiButton 
        onEmojiSelect={handleEmojiReaction}
        disabled={!ws || ws.readyState !== WebSocket.OPEN}
      />
    </div>

    {/* Leave Button */}
    <div className="text-center flex-shrink-0">
      <button
        onClick={handleLeaveClick}
        onTouchStart={(e) => { e.preventDefault(); handleLeaveClick(); }}
        className="px-5 sm:px-6 md:px-7 py-2.5 sm:py-3 md:py-3.5 rounded-xl sm:rounded-2xl border-2 bg-white font-semibold cursor-pointer text-sm sm:text-base md:text-lg min-h-[40px] sm:min-h-[44px] md:min-h-[48px] transition-all duration-200 shadow-[0_3px_8px_rgba(139,92,246,0.2)] sm:shadow-[0_4px_12px_rgba(139,92,246,0.2)] hover:transform hover:-translate-y-0.5 w-full sm:w-auto"
        style={{ 
          borderColor: "var(--admin-button)",
          color: "var(--admin-button)"
        }}
        onMouseEnter={(e) => {
          e.target.style.background = "var(--admin-button)";
          e.target.style.color = "#fff";
        }}
        onMouseLeave={(e) => {
          e.target.style.background = "#fff";
          e.target.style.color = "var(--admin-button)";
        }}
      >
        Leave Session
      </button>
    </div>
    {/* Leave confirmation modal */}
    {showLeaveConfirm && (
      <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-[1000] p-3 sm:p-4">
        <div className="bg-white p-6 sm:p-7 md:p-8 rounded-xl sm:rounded-2xl max-w-[95%] sm:max-w-[90%] w-full sm:w-[380px] md:w-[400px] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 sm:h-1.5 bg-gradient-to-r from-red-400 to-red-500" />
          
          <h3 className="m-0 mb-3 sm:mb-4 text-gray-800 text-lg sm:text-xl md:text-2xl font-semibold text-center">
            Leave Session?
          </h3>
          
          <p className="text-gray-600 m-0 mb-5 sm:mb-6 md:mb-7 text-center leading-relaxed text-sm sm:text-base">
            Are you sure you want to leave this session? You'll need the session code to rejoin.
          </p>
          
          <div className="flex justify-center gap-3 sm:gap-4 flex-wrap">
            <button 
              onClick={() => setShowLeaveConfirm(false)}
              className="px-5 sm:px-6 md:px-7 py-2 sm:py-2.5 md:py-3 border border-slate-300 rounded-lg bg-slate-50 text-gray-600 cursor-pointer font-semibold text-xs sm:text-sm md:text-base transition-all duration-200 min-w-[100px] sm:min-w-[110px] md:min-w-[120px] flex-1 max-w-[45%] hover:bg-slate-100"
            >
              Stay
            </button>
            
            <button 
              onClick={handleLeaveSession}
              className="px-5 sm:px-6 md:px-7 py-2 sm:py-2.5 md:py-3 border-none rounded-lg bg-gradient-to-br from-red-400 to-red-500 text-white cursor-pointer font-semibold text-xs sm:text-sm md:text-base transition-all duration-200 min-w-[100px] sm:min-w-[110px] md:min-w-[120px] flex-1 max-w-[45%] shadow-md hover:from-red-500 hover:to-red-600"
            >
              Leave Session
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Avatar Customization Modal */}
    {showAvatarModal && (
      <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-[2000] p-3 sm:p-4 md:p-5">
        <div 
          data-avatar-modal
          className="bg-white rounded-[16px] sm:rounded-[20px] p-5 sm:p-6 md:p-7 lg:p-8 max-w-[95%] sm:max-w-[90%] md:max-w-[500px] w-full max-h-[85vh] sm:max-h-[80vh] overflow-auto shadow-xl"
        >
          {/* Modal Header */}
          <div className="flex justify-between items-center mb-4 sm:mb-5 md:mb-6">
            <h2 className="m-0 text-gray-700 text-xl sm:text-2xl font-semibold">
              Customize Your Avatar
            </h2>
            <button
              onClick={() => setShowAvatarModal(false)}
              className="bg-transparent border-none text-xl sm:text-2xl cursor-pointer text-gray-500 p-1 rounded-full w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center transition-all duration-200 hover:bg-gray-100 hover:text-gray-700"
            >
              ×
            </button>
          </div>

          {/* Current Avatar Preview */}
          <div className="text-center mb-4 sm:mb-5 md:mb-6 p-4 sm:p-5 md:p-6 bg-slate-50 rounded-xl sm:rounded-2xl border-2 border-slate-200">
            <h3 className="m-0 mb-3 sm:mb-4 text-gray-700 text-base sm:text-lg font-semibold">
              Current Avatar
            </h3>

            <div className="w-[80px] h-[80px] sm:w-[90px] sm:h-[90px] md:w-[100px] md:h-[100px] rounded-full bg-white flex items-center justify-center mx-auto mb-2 sm:mb-3 border-3 sm:border-4 border-white shadow-lg overflow-hidden">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={`${process.env.PUBLIC_URL}${AVATARS[(pendingAvatar ?? selectedAvatar) % AVATARS.length]}?v=${Date.now()}`}
                  alt="Current Avatar"
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            <div className="text-gray-500 text-sm sm:text-base font-medium">
              {avatarOptions[pendingAvatar ?? selectedAvatar]?.name || "Avatar"}
            </div>
          </div>

          {/* Avatar Selection Grid */}
          <div className="mb-4 sm:mb-5 md:mb-6">
            <h3 className="m-0 mb-3 sm:mb-4 text-gray-700 text-base sm:text-lg font-semibold">
              Choose New Avatar
            </h3>
            
            {/* Choose Image Button */}
            <div className="mb-2 sm:mb-3 text-left">
              <label
                htmlFor="lobby-profile-image-input"
                className="inline-block px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl border-2 border-purple-600 bg-white text-purple-600 font-bold cursor-pointer transition-all duration-200 hover:bg-purple-600 hover:text-white text-xs sm:text-sm"
              >
                Choose Image
              </label>
              <input
                id="lobby-profile-image-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const dataUrl = String(reader.result || "");
                    setProfileImage(dataUrl);
                    try {
                      sessionStorage.setItem("profileImage", dataUrl);
                      sessionStorage.setItem(`profileImage_${normalizedSessionCode}`, dataUrl);
                    } catch {}
                    profile?.setProfilePicture?.({ type: "image", src: dataUrl }, { sessionCode: normalizedSessionCode });
                    profile?.refreshProfile?.();
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </div>
            
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-3 md:gap-4">
              {avatarOptions.map((avatar) => {
                const isSelected = (pendingAvatar ?? selectedAvatar) === avatar.id;
                return (
                  <div
                    key={avatar.id}
                    onClick={() => {
                      setPendingAvatar(avatar.id);
                      setProfileImage(null);
                      profile?.setProfilePicture?.({ type: "avatar", src: String(avatar.id) }, { sessionCode: normalizedSessionCode });
                      profile?.refreshProfile?.();
                    }}
                    className={`w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full bg-white flex items-center justify-center cursor-pointer transition-all duration-200 overflow-hidden ${
                      isSelected 
                        ? 'border-3 sm:border-4 border-purple-600 scale-105 sm:scale-110 shadow-md sm:shadow-lg' 
                        : 'border-2 sm:border-3 border-gray-200 scale-100 shadow-sm hover:scale-102 sm:hover:scale-105'
                    }`}
                  >
                    <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 flex items-center justify-center">
                      <img 
                        src={`${process.env.PUBLIC_URL}${AVATARS[(avatar.id || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                        alt={`Avatar ${avatar.id}`} 
                        className="w-full h-full object-contain" 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 sm:gap-3 justify-end">
            <button
              onClick={() => setShowAvatarModal(false)}
              className="px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 md:py-3 rounded-lg border-2 border-slate-200 bg-white text-gray-500 font-semibold cursor-pointer text-xs sm:text-sm transition-all duration-200 hover:bg-slate-50 hover:border-slate-300"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                const finalId = (pendingAvatar ?? selectedAvatar);
                setSelectedAvatar(finalId);
                sessionStorage.setItem("selectedAvatar", finalId.toString());
                sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, finalId.toString());
                profile?.setProfilePicture?.({ type: "avatar", src: String(finalId) }, { sessionCode: normalizedSessionCode });
                profile?.refreshProfile?.();
                setShowAvatarModal(false);
              }}
              className="px-4 sm:px-5 md:px-6 py-2 sm:py-2.5 md:py-3 rounded-lg border-none bg-purple-600 text-white font-semibold cursor-pointer text-xs sm:text-sm transition-all duration-200 hover:bg-purple-700 hover:-translate-y-px"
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
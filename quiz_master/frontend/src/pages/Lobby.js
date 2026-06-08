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
      const sessionPairKey = `joined_session_${sessionCode}_${username}`;
      const sessionPairData = localStorage.getItem(sessionPairKey);
      if (sessionPairData) {
        return true;
      }
      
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
    return sessionPlayerName || globalPlayerName;
  });
  
  const [selectedAvatar, setSelectedAvatar] = useState(() => profile?.selectedAvatar ?? 0);
  const [profileImage, setProfileImage] = useState(() => profile?.profileImage ?? null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState(null);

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

  // Add missing function definitions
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

  const handleLeaveClick = () => {
    setShowLeaveConfirm(true);
  };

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

  // Your existing useEffect hooks
  useEffect(() => { setSelectedAvatar(profile?.selectedAvatar ?? 0); }, [profile?.selectedAvatar]);
  useEffect(() => { setProfileImage(profile?.profileImage ?? null); }, [profile?.profileImage]);

  // Add this new useEffect for better mobile viewport handling
  useEffect(() => {
    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };

    setVh();
    window.addEventListener('resize', setVh);
    return () => window.removeEventListener('resize', setVh);
  }, []);

  // Rest of your existing useEffect hooks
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

  const calculateRandomPosition = (index, total) => {
    if (total <= 0) return { x: 0, y: 0 };

    const isMobile = window.innerWidth < 768;
    const seed = Array.from(String(normalizedSessionCode || "")).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rotation = ((Math.sin(seed) + 1) / 2) * 2 * Math.PI;
    const angle = (index * (2 * Math.PI) / total) + rotation;
    const radius = isMobile ? 100 : 165;

    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--admin-bg)" }}>
        <div className="bg-white p-6 sm:p-8 md:p-10 rounded-2xl text-center shadow-lg">
          <h2 className="m-0 text-[var(--admin-button)] text-xl sm:text-2xl font-semibold">Loading...</h2>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="min-h-screen p-3 sm:p-4 md:p-6 lg:p-8 xl:p-12 w-full overflow-x-hidden"
      style={{ 
        background: "var(--admin-bg)",
        minHeight: 'calc(var(--vh, 1vh) * 100)'
      }}
    >
      <div className="max-w-[900px] w-full mx-auto bg-[#fcfcfc] rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 shadow-lg flex flex-col gap-4 sm:gap-6 h-auto min-h-[85vh] sm:min-h-[90vh]">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 sm:gap-6 flex-shrink-0" data-profile-section>
          <div className="text-left flex-1 min-w-0">
            <h1 className="m-0 mb-2 text-[var(--admin-button)] text-2xl sm:text-3xl md:text-4xl font-bold break-words">
              Quiz Lobby
            </h1>
            <div className="space-y-1">
              <p className="m-0 text-gray-600 font-semibold text-sm sm:text-base break-words">
                Session: <strong className="text-[var(--admin-button)]">{sessionCode}</strong>
              </p>
              <p className="m-0 text-[var(--admin-border)] font-bold text-sm sm:text-base break-words">
                Welcome, <strong className="text-[var(--admin-button)]">{playerName}</strong>!
              </p>
            </div>
          </div>

          {/* Profile Section */}
<div className="relative w-full sm:w-auto">
  <div
    onClick={() => setShowProfileDropdown(!showProfileDropdown)}
    className="flex items-center gap-3 px-4 py-3 bg-slate-50 rounded-xl border-2 border-slate-200 cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:border-slate-300 w-full sm:min-w-[160px]"
  >
    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center border-2 border-white shadow-md overflow-hidden flex-shrink-0">
      {profileImage ? (
        <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
      ) : (
        <div className="w-6 h-6 flex items-center justify-center">
          <img 
            src={`${process.env.PUBLIC_URL}${AVATARS[(selectedAvatar || 0) % AVATARS.length]}?v=${avatarVersion}`} 
            alt="avatar" 
            className="w-full h-full object-contain" 
          />
        </div>
      )}
    </div>
    
    <div className="flex-1 min-w-0">
      <div className="font-semibold text-gray-700 text-sm leading-tight truncate">
        {playerName}
      </div>
      <div className="text-gray-500 text-xs leading-tight truncate">
        {profileImage ? "Custom image" : (avatarOptions[selectedAvatar]?.name || "Avatar")}
      </div>
    </div>

    <div className={`text-gray-500 text-xs transition-transform duration-200 flex-shrink-0 ${showProfileDropdown ? 'rotate-180' : 'rotate-0'}`}>
      ▼
    </div>
  </div>

  {showProfileDropdown && (
    <div className="absolute top-full right-0 mt-2 bg-white rounded-xl border-2 border-slate-200 shadow-xl z-50 w-full sm:w-48 overflow-hidden">
      <button
        onClick={() => { 
          // Initialize pendingAvatar with current selectedAvatar when opening modal
          setPendingAvatar(selectedAvatar); 
          setShowAvatarModal(true); 
          setShowProfileDropdown(false); 
        }}
        className="w-full px-4 py-3 border-none bg-transparent text-left cursor-pointer text-sm font-medium text-gray-700 transition-colors hover:bg-slate-50"
      >
        ✏️ Edit Avatar
      </button>
    </div>
  )}
</div>
        </div>

        {/* Participants Section */}
        <div className="w-full border-2 border-gray-100 rounded-xl sm:rounded-2xl p-4 sm:p-6 bg-[#FAFAFA] flex-1 min-h-[300px] sm:min-h-[400px] flex flex-col">
          <h2 className="m-0 mb-4 sm:mb-6 text-gray-700 text-center text-lg sm:text-xl md:text-2xl font-semibold">
            Players ({participants.length})
          </h2>
          
          {participants.length === 0 ? (
            <div className="text-center py-8 sm:py-12 text-gray-400 text-base sm:text-lg flex-1 flex items-center justify-center">
              Waiting for players to join...
            </div>
          ) : (
            <div className="relative w-full h-full flex-1 flex items-center justify-center overflow-visible">
              {/* Center "You" player */}
              {playerName && (
                <div className="relative z-10">
                  <div className="bg-white w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center mx-auto mb-2 font-bold shadow-lg border-4 border-white overflow-hidden">
                    {profileImage ? (
                      <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 flex items-center justify-center">
                        <img 
                          src={`${process.env.PUBLIC_URL}${AVATARS[(selectedAvatar || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                          alt="avatar" 
                          className="w-full h-full object-contain" 
                        />
                      </div>
                    )}
                  </div>
                  <div className="text-center font-bold text-[var(--admin-button)] text-sm sm:text-base">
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
                      className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 transition-all duration-500 z-20"
                      style={{
                        transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`
                      }}
                    >
                      <div className="bg-white w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center mx-auto mb-1 font-bold shadow-md border-3 border-white relative overflow-hidden">
                        <div className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center">
                          <img 
                            src={`${process.env.PUBLIC_URL}${AVATARS[(participantAvatarId || 0) % AVATARS.length]}?v=${avatarVersion}`} 
                            alt="avatar" 
                            className="w-full h-full object-contain" 
                          />
                        </div>
                      </div>
                      <div className="text-center font-semibold text-gray-700 text-xs sm:text-sm max-w-[60px] sm:max-w-[70px] overflow-hidden text-ellipsis whitespace-nowrap">
                        {participant.username}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Status Message */}
        <div className="bg-gray-100 border-2 rounded-xl sm:rounded-2xl p-4 text-center flex-shrink-0" style={{ borderColor: "var(--admin-button)" }}>
          <h3 className="m-0 mb-2 text-gray-700 text-sm sm:text-base font-semibold">
            Waiting for Host to Start
          </h3>
          <p className="m-0 text-gray-600 text-xs sm:text-sm leading-tight px-2">
            The quiz will begin automatically when the host starts the session.
          </p>
        </div>

        {/* Action Buttons Section */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-stretch sm:items-center flex-shrink-0">
          {/* Emoji Reactions Button */}
          <div className="flex-1 sm:flex-none text-center">
            <ReactEmojiButton 
              onEmojiSelect={handleEmojiReaction}
              disabled={!ws || ws.readyState !== WebSocket.OPEN}
            />
          </div>

          {/* Leave Button */}
          <div className="flex-1 sm:flex-none text-center">
            <button
              onClick={handleLeaveClick}
              className="px-6 py-3 rounded-xl border-2 bg-white font-semibold cursor-pointer text-base min-h-[48px] transition-all duration-200 shadow-md hover:transform hover:-translate-y-0.5 w-full"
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
        </div>

        {/* Leave Confirmation Modal */}
        {showLeaveConfirm && (
          <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-50 p-4">
            <div className="bg-white p-6 rounded-2xl max-w-md w-full shadow-xl">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-400 to-red-500" />
              
              <h3 className="m-0 mb-4 text-gray-800 text-xl font-semibold text-center">
                Leave Session?
              </h3>
              
              <p className="text-gray-600 m-0 mb-6 text-center leading-relaxed text-sm">
                Are you sure you want to leave this session? You'll need the session code to rejoin.
              </p>
              
              <div className="flex gap-3 justify-center">
                <button 
                  onClick={() => setShowLeaveConfirm(false)}
                  className="px-6 py-2.5 border border-slate-300 rounded-lg bg-slate-50 text-gray-600 cursor-pointer font-semibold text-sm transition-all duration-200 flex-1 hover:bg-slate-100"
                >
                  Stay
                </button>
                
                <button 
                  onClick={handleLeaveSession}
                  className="px-6 py-2.5 border-none rounded-lg bg-gradient-to-br from-red-400 to-red-500 text-white cursor-pointer font-semibold text-sm transition-all duration-200 flex-1 shadow-md hover:from-red-500 hover:to-red-600"
                >
                  Leave Session
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Avatar Modal */}
{showAvatarModal && (
  <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-50 p-4">
    <div 
      data-avatar-modal
      className="bg-white rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-auto shadow-xl"
    >
      <div className="flex justify-between items-center mb-6">
        <h2 className="m-0 text-gray-700 text-xl font-semibold">
          Customize Avatar
        </h2>
        <button
          onClick={() => {
            // Reset pending avatar when closing without saving
            setPendingAvatar(null);
            setShowAvatarModal(false);
          }}
          className="bg-transparent border-none text-2xl cursor-pointer text-gray-500 p-1 rounded-full w-8 h-8 flex items-center justify-center transition-all duration-200 hover:bg-gray-100 hover:text-gray-700"
        >
          ×
        </button>
      </div>

      {/* Current Avatar Preview */}
      <div className="text-center mb-6 p-5 bg-slate-50 rounded-xl border-2 border-slate-200">
        <h3 className="m-0 mb-4 text-gray-700 text-lg font-semibold">
          {pendingAvatar !== null ? "Preview" : "Current Avatar"}
        </h3>
        <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center mx-auto mb-3 border-4 border-white shadow-lg overflow-hidden">
          {pendingAvatar !== null || !profileImage ? (
            <img
              src={`${process.env.PUBLIC_URL}${AVATARS[((pendingAvatar !== null ? pendingAvatar : selectedAvatar) || 0) % AVATARS.length]}?v=${Date.now()}`}
              alt="Current Avatar"
              className="w-full h-full object-contain"
            />
          ) : (
            <img src={profileImage} alt="Profile" className="w-full h-full object-cover" />
          )}
        </div>
        <div className="text-gray-500 text-base font-medium">
          {pendingAvatar !== null || !profileImage
            ? (avatarOptions[pendingAvatar !== null ? pendingAvatar : selectedAvatar]?.name || "Avatar")
            : "Custom image"}
        </div>
        {pendingAvatar !== null && (
          <div className="text-xs text-purple-600 mt-2 font-medium">
            
          </div>
        )}
      </div>

      {/* Avatar Selection */}
      <div className="mb-6">
        <h3 className="m-0 mb-4 text-gray-700 text-lg font-semibold">
          Choose Avatar
        </h3>
        
        <div className="mb-3">
          <label
            htmlFor="lobby-profile-image-input"
            className="inline-block px-4 py-2.5 rounded-xl border-2 border-purple-600 bg-white text-purple-600 font-bold cursor-pointer transition-all duration-200 hover:bg-purple-600 hover:text-white text-sm"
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
                // Set profile image immediately and clear pending avatar
                setProfileImage(dataUrl);
                setPendingAvatar(null);
                try {
                  sessionStorage.setItem("profileImage", dataUrl);
                  sessionStorage.setItem(`profileImage_${normalizedSessionCode}`, dataUrl);
                } catch {}
                profile?.setProfileImage?.(dataUrl, { sessionCode: normalizedSessionCode });
                profile?.refreshProfile?.();
                // Broadcast to AudienceDisplay via WebSocket
                try {
                  if (ws && ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                      action: 'profile_image_update',
                      username: playerName,
                      image_data: dataUrl
                    }));
                  }
                } catch {}
              };
              reader.readAsDataURL(file);
            }}
          />
        </div>
        
        <div className="grid grid-cols-4 gap-3">
          {avatarOptions.map((avatar) => {
            // Determine active selection state
            const isSelected = pendingAvatar !== null
              ? pendingAvatar === avatar.id
              : (!profileImage && selectedAvatar === avatar.id);
            return (
              <div
                key={avatar.id}
                onClick={() => {
                  // ONLY set pending avatar for preview - DON'T save anything else
                  setPendingAvatar(avatar.id);
                  // DON'T setProfileImage(null) here - this was causing the issue
                  // DON'T call profile context functions
                }}
                className={`w-16 h-16 rounded-full bg-white flex items-center justify-center cursor-pointer transition-all duration-200 overflow-hidden ${
                  isSelected 
                    ? 'border-4 border-purple-600 scale-110 shadow-lg' 
                    : 'border-2 border-gray-200 shadow-sm hover:scale-105'
                }`}
              >
                <div className="w-12 h-12 flex items-center justify-center">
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

      <div className="flex gap-3 justify-end">
        <button
          onClick={() => {
            // Reset pending avatar when canceling
            setPendingAvatar(null);
            setShowAvatarModal(false);
          }}
          className="px-5 py-2.5 rounded-lg border-2 border-slate-200 bg-white text-gray-500 font-semibold cursor-pointer text-sm transition-all duration-200 hover:bg-slate-50 hover:border-slate-300"
        >
          Cancel
        </button>
        <button
          onClick={() => {
            if (pendingAvatar !== null) {
              // User selected a new avatar - save it
              const finalId = pendingAvatar;
              
              // Apply the changes to actual state
              setSelectedAvatar(finalId);
              setProfileImage(null); // Clear profile image when selecting avatar
              
              // Save to session storage
              sessionStorage.setItem("selectedAvatar", finalId.toString());
              sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, finalId.toString());
              
              // Clear profile image from storage
              sessionStorage.removeItem("profileImage");
              sessionStorage.removeItem(`profileImage_${normalizedSessionCode}`);
              
              // Update profile context - ONLY HERE when saving
              profile?.setProfilePicture?.({ type: "avatar", src: String(finalId) }, { sessionCode: normalizedSessionCode });
              profile?.refreshProfile?.();
            }
            
            // Reset pending state and close modal
            setPendingAvatar(null);
            setShowAvatarModal(false);
          }}
          className="px-5 py-2.5 rounded-lg border-none bg-purple-600 text-white font-semibold cursor-pointer text-sm transition-all duration-200 hover:bg-purple-700 hover:-translate-y-px"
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
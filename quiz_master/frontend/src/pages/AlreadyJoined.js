import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";

export default function AlreadyJoined() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [sessionInfo, setSessionInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [canRejoin, setCanRejoin] = useState(false);
  const [rejoining, setRejoining] = useState(false);
  const code = (params.get("code") || "").trim();

  // Helper function to find session pair data for a given session code
  const findSessionPairData = (sessionCode) => {
    try {
      const allKeys = Object.keys(localStorage);
      const sessionKeys = allKeys.filter(key => 
        key.startsWith(`joined_session_${sessionCode}_`) && key.includes('_')
      );
      
      if (sessionKeys.length > 0) {
        // Return the first valid session pair found
        const sessionData = localStorage.getItem(sessionKeys[0]);
        if (sessionData) {
          return JSON.parse(sessionData);
        }
      }
      
      // Fallback: check sessionStorage for active sessions
      const sessionStorageKeys = Object.keys(sessionStorage);
      const activeSessionKeys = sessionStorageKeys.filter(key => 
        key.startsWith(`playerName_${sessionCode}`)
      );
      
      if (activeSessionKeys.length > 0) {
        const username = sessionStorage.getItem(activeSessionKeys[0]);
        if (username) {
          return { username, sessionCode };
        }
      }
      
      return null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const checkSessionStatus = async () => {
      if (!code) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(apiUrl(`api/session/${code}/`));
        setSessionInfo(response.data);
        
        // Find the username+session pair for this session
        const sessionPairData = findSessionPairData(code);
        
        if (!sessionPairData) {
          // No valid session pair found - redirect to join page
          console.log("No session pair data found, redirecting to join page");
          navigate(`/join/details?code=${code}`);
          return;
        }
        
        const { username: storedUsername } = sessionPairData;
        
        // Check for active session tracking (indicates multiple tabs) with heartbeat freshness
        const sessionKey = `active_session_${code}_${storedUsername}`;
        const raw = localStorage.getItem(sessionKey);
        let isMultipleTabs = false;
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            const lastSeen = Number(parsed?.lastSeen || 0);
            // Consider tab active only if heartbeat is fresh (<5s)
            isMultipleTabs = lastSeen > 0 && (Date.now() - lastSeen) < 5000;
          } catch {
            // Legacy values (string tabId) - treat as not fresh
            isMultipleTabs = false;
          }
        }
        
        if (isMultipleTabs) {
          // Multiple tabs detected - show restriction without rejoin button
          console.log("Multiple tabs detected, showing restriction");
          setCanRejoin(false);
        } else {
          // Legitimate rejoin scenario - check session status
          if (!response.data.started) {
            // Session not started - allow rejoin to lobby
            setCanRejoin(true);
          } else {
            // Quiz has started - check if user is still a participant
            const isParticipant = response.data.participants && 
              response.data.participants.some(p => p.username === storedUsername);
            
            if (isParticipant) {
              // Allow rejoin to active quiz
              setCanRejoin(true);
            } else {
              setCanRejoin(false);
            }
          }
        }
      } catch (error) {
        console.error("Error checking session status:", error);
        setCanRejoin(false);
      } finally {
        setLoading(false);
      }
    };

    checkSessionStatus();
  }, [code, navigate]);

  const handleRejoin = async () => {
    setRejoining(true);
    console.log("=== REJOIN ATTEMPT STARTED ===");
    console.log("Session code:", code);
    
    // Get session pair data for this session
    const sessionPairData = findSessionPairData(code);
    
    if (!sessionPairData) {
      console.log("❌ No valid session pair found, redirecting to join page");
      navigate(`/join/details?code=${code}`);
      return;
    }
    
    const { username: playerName, avatarId, profileImage } = sessionPairData;
    
    console.log("Rejoin - Using session pair data:", {
      playerName,
      sessionCode: code,
      avatarId,
      hasProfileImage: !!profileImage
      });
      
      if (sessionInfo?.started) {
        // Check if user is still a participant in the active quiz
        const isParticipant = sessionInfo.participants && 
          sessionInfo.participants.some(p => p.username === playerName);
        
        console.log("Quiz started, checking participant status:", {
          isParticipant,
          participants: sessionInfo.participants
        });
        
        if (isParticipant) {
          console.log("✅ Rejoin - Direct navigation to active quiz with:", { playerName, code });
          // Ensure essential session data exists for AnswerPage access guards
          try {
            sessionStorage.setItem("sessionId", code);
            sessionStorage.setItem(`playerName_${code}`, playerName);
            sessionStorage.setItem("playerName", playerName);
            // Restore selected avatar if available
            const avatarIdToUse = avatarId || 0;
            sessionStorage.setItem('selectedAvatar', String(avatarIdToUse));
            sessionStorage.setItem(`selectedAvatar_${code}`, String(avatarIdToUse));
            // Restore profile image if available
            if (profileImage) {
              sessionStorage.setItem("profileImage", profileImage);
              sessionStorage.setItem(`profileImage_${code}`, profileImage);
            }
          } catch {}
          navigate(`/answer/${code}`);
        } else {
          console.log("❌ Rejoin - User not in active quiz, redirecting to join page");
          navigate(`/join/details?code=${code}&rejoin=true&username=${encodeURIComponent(playerName)}`);
        }
      } else {
        console.log("✅ Rejoin - Preparing to rejoin lobby:", { playerName, code });
        
        // Ensure session data is properly set before navigation and re-register with backend
        try {
          sessionStorage.setItem("sessionId", code);
          sessionStorage.setItem(`playerName_${code}`, playerName);
          sessionStorage.setItem("playerName", playerName);
          // Restore selected avatar if available
          const avatarIdToUse = avatarId || 0;
          sessionStorage.setItem('selectedAvatar', String(avatarIdToUse));
          sessionStorage.setItem(`selectedAvatar_${code}`, String(avatarIdToUse));
          // Restore profile image if available
          if (profileImage) {
            sessionStorage.setItem("profileImage", profileImage);
            sessionStorage.setItem(`profileImage_${code}`, profileImage);
          }
          console.log("✅ Session data restored before navigation");

          // Before going to lobby, ensure the player is re-registered server-side
          try {
            await axios.post(apiUrl(`api/join/${encodeURIComponent(code)}/`), {
              username: playerName,
              avatar_id: parseInt(avatarIdToUse, 10) || 0,
              is_rejoin: true
            });
            console.log("✅ Re-register join successful (is_rejoin)");
          } catch (joinError) {
            console.warn("Re-register join failed:", joinError?.response || joinError);
            const status = joinError?.response?.status;
            // If conflict (already registered), treat as okay and proceed to lobby
            if (status === 409) {
              console.log("409 Conflict on rejoin: treating as already registered, proceeding to lobby");
            } else if (status === 404) {
              // Session not found; send to details to re-validate flow
              navigate(`/join/details?code=${code}&rejoin=true&username=${encodeURIComponent(playerName)}`);
              return;
            } else {
              // On other errors, still try to proceed to lobby; WS may handle denial
              console.log("Non-409 rejoin error; proceeding to lobby anyway");
            }
          }
        } catch (error) {
          console.warn("Error restoring session data:", error);
        }
        
      navigate(`/lobby/${code}`);
      }
    
      setRejoining(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#6a11cb] to-[#2575fc] font-['Inter','Poppins',sans-serif] p-4">
        <div className="bg-white p-8 rounded-[20px] text-center shadow-[0_10px_30px_rgba(0,0,0,0.15)] w-full max-w-[420px]">
          <h2 className="m-0 mb-4 text-[#6a11cb] text-[clamp(1.1rem,4.2vw,1.5rem)]">
            Checking Session...
          </h2>
          <p className="m-0 text-[#666] leading-[1.5] text-[clamp(1rem,3.6vw,1.05rem)]">
            Verifying your session status...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#6a11cb] to-[#2575fc] font-['Inter','Poppins',sans-serif] p-4">
      <div className="bg-white p-8 rounded-[20px] text-center shadow-[0_10px_30px_rgba(0,0,0,0.15)] w-full max-w-[420px]">
        <h2 className="m-0 mb-4 text-[#6a11cb] text-[clamp(1.1rem,4.2vw,1.5rem)]">
          Already Joined
        </h2>
        
        {sessionInfo && (
          <div className="mb-6">
            <p className="m-0 mb-2 text-[#666] text-[clamp(1rem,3.6vw,1.05rem)]">
              Session: <strong>{code}</strong>
            </p>
            <p className="m-0 text-[#666] text-[clamp(1rem,3.6vw,1.05rem)]">
              Status: {sessionInfo.started ? "Quiz in Progress" : "Waiting to Start"}
            </p>
          </div>
        )}

        {canRejoin ? (
          <div>
            <p className="m-0 mb-6 text-[#666] leading-[1.5] text-[clamp(1rem,3.6vw,1.05rem)]">
              You can rejoin this session. Click below to continue where you left off.
            </p>
            <div className="flex gap-3 flex-col">
          <button
            onClick={handleRejoin}
            disabled={rejoining}
                className="w-full py-[14px] px-6 rounded-2xl border-none bg-gradient-to-r from-[#8b5cf6] to-[#ec4899] text-white font-bold cursor-pointer text-base disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {rejoining ? "Rejoining..." : "Rejoin Session"}
          </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="m-0 mb-6 text-[#666] leading-[1.5] text-[clamp(1rem,3.6vw,1.05rem)]">
              You may have this session open in another tab, or the session may have ended. 
              Please check your other tabs or join a new session.
            </p>
            <div className="flex gap-3 flex-col">
        <button
                onClick={() => navigate(`/join/details?code=${code}`)}
                className="w-full py-[14px] px-6 rounded-2xl border-none bg-gradient-to-r from-[#8b5cf6] to-[#ec4899] text-white font-bold cursor-pointer text-base"
        >
                Try Joining Again
        </button>
              <button 
                onClick={() => navigate("/")}
                className="w-full py-[12px] px-6 rounded-2xl border-2 border-[#8b5cf6] bg-white text-[#8b5cf6] font-semibold cursor-pointer text-base"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
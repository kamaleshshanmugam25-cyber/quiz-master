import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import avatarOptions from "../avatarOptions";
import { AVATARS } from "../assets/Avatar";

/**
 * ParticipantBubbles.jsx
 *
 * Standalone page that shows participants in a responsive grid layout
 * with avatars and usernames, similar to AudienceDisplay lobby view.
 */

export default function ParticipantBubbles({
  participants = [],
  phase = "lobby",
  sessionCode,
  maxVisible = 12,
  stayMs = 10000,
  suppressInitial = true,
  renderAvatar, // optional: (participant) => ReactNode
}) {
  const params = useParams();
  // Allow route param to supply a session code when visited directly
  let effectiveSessionCode = sessionCode ?? params?.sessionCode;
  if (!effectiveSessionCode) {
    // try to parse from pathname: /participant-bubbles/12345
    try {
      const parts = window.location.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("participant-bubbles");
      if (idx >= 0 && parts.length > idx + 1) effectiveSessionCode = parts[idx + 1];
    } catch (e) {
      /* noop */
    }
  }

  const [visibleParticipants, setVisibleParticipants] = useState([]);
  const [allParticipants, setAllParticipants] = useState([]);
  const prevUsernamesRef = useRef(new Set());
  const didHydrateRef = useRef(false);

  // Helper: get user profile data for avatar display
  const getUserProfileData = (username, avatarId = 0) => {
    const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
    return { 
      type: "avatar", 
      src: `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${v}` 
    };
  };

  // If caller didn't pass a renderAvatar, use avatarOptions mapping by avatar_id
  const effectiveRenderAvatar = typeof renderAvatar === "function"
    ? renderAvatar
    : (p) => {
      if (!p) return null;
      // Support multiple possible avatar field names from different pages/versions
      const avatarField = p?.avatar_id ?? p?.selectedAvatar ?? p?.selected_avatar ?? p?.avatar ?? p?.avatarId ?? 0;
      const id = Number(avatarField) || 0;
      const file = AVATARS[id % AVATARS.length];
      if (file) {
        const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
        return (<img src={`${process.env.PUBLIC_URL}${file}?v=${v}`} alt="avatar" style={{ width: 64, height: 64, objectFit: "contain" }} />);
      }
      const opt = avatarOptions[id % avatarOptions.length];
      return opt?.svg ?? null;
    };

  // Fetch participants from API
  const fetchParticipants = async () => {
    if (!effectiveSessionCode) return;
    
    try {
      const response = await axios.get(apiUrl(`api/session/${effectiveSessionCode}/participants/`));
      const participantsData = response.data || [];
      setAllParticipants(participantsData);
      
      // Update visible participants (all participants in grid view)
      setVisibleParticipants(participantsData);
    } catch (error) {
      console.error("Failed to fetch participants:", error);
    }
  };

  // Use websocket subscription for real-time lobby updates when session code is present
  useEffect(() => {
    if (!effectiveSessionCode) return;

    let ws = null;
    let closed = false;

    // Initial fetch
    fetchParticipants();

    try {
      ws = new WebSocket(wsUrl(`ws/quiz/${effectiveSessionCode}/`));
    } catch (e) {
      console.warn("WebSocket not available:", e);
      return;
    }

    ws.onopen = () => {
      // no-op
    };

    ws.onmessage = (ev) => {
      let data = null;
      try { data = JSON.parse(ev.data); } catch { return; }
      if (!data || typeof data !== "object") return;

      if (data.type === "lobby_update") {
        // Refresh participants when lobby updates
        fetchParticipants();
      }
    };

    ws.onclose = () => { closed = true; };
    ws.onerror = (e) => { console.warn("WebSocket error:", e); };

    return () => {
      try { if (ws && !closed) ws.close(); } catch (e) {}
    };
  }, [effectiveSessionCode]);

  // Set up polling for participants (fallback if WS fails)
  useEffect(() => {
    if (!effectiveSessionCode) return;

    const interval = setInterval(fetchParticipants, 3000);
    return () => clearInterval(interval);
  }, [effectiveSessionCode]);

  // Only render during lobby for cohesion with the game flow
  // If this page is visited directly with a sessionCode in the URL,
  // show the bubbles page so it isn't blank.
  const show = phase === "lobby" || Boolean(effectiveSessionCode);

  return (
    <>
      <style>{`
        .participant-bubbles-container {
          min-height: 100vh;
          background: linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%);
          padding: 20px;
          overflow: auto;
        }

        .participant-bubbles-header {
          text-align: center;
          margin-bottom: 30px;
        }

        .participant-bubbles-title {
          color: white;
          font-size: 2.5rem;
          font-weight: bold;
          margin-bottom: 10px;
          text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }

        .participant-bubbles-subtitle {
          color: rgba(255,255,255,0.9);
          font-size: 1.5rem;
          font-weight: 600;
        }

        .participant-bubbles-session-code {
          background: rgba(255,255,255,0.2);
          color: white;
          padding: 10px 20px;
          border-radius: 50px;
          font-size: 1.2rem;
          font-weight: bold;
          display: inline-block;
          margin-top: 10px;
          backdrop-filter: blur(10px);
        }

        .participant-bubbles-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 20px;
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }

        .participant-bubble-card {
          background: white;
          border-radius: 20px;
          padding: 15px;
          text-align: center;
          box-shadow: 0 8px 25px rgba(0,0,0,0.15);
          transition: all 0.3s ease;
          border: 3px solid rgba(255,255,255,0.8);
        }

        .participant-bubble-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 12px 35px rgba(0,0,0,0.2);
        }

        .participant-avatar-container {
          width: 80px;
          height: 80px;
          margin: 0 auto 12px;
          background: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          border: 3px solid #E5E7EB;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }

        .participant-avatar {
          width: 70px;
          height: 70px;
          object-fit: contain;
          border-radius: 50%;
        }

        .participant-avatar-initial {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          font-weight: bold;
          color: #8B5CF6;
          background: #F3F4F6;
          border-radius: 50%;
        }

        .participant-username {
          font-size: 1rem;
          font-weight: 600;
          color: #374151;
          margin: 0;
          word-break: break-word;
          line-height: 1.3;
        }

        .participant-count {
          text-align: center;
          color: white;
          font-size: 1.3rem;
          font-weight: 600;
          margin-bottom: 20px;
          background: rgba(255,255,255,0.2);
          padding: 10px 20px;
          border-radius: 50px;
          display: inline-block;
          backdrop-filter: blur(10px);
        }

        .empty-state {
          text-align: center;
          color: white;
          font-size: 1.5rem;
          margin-top: 50px;
        }

        @media (max-width: 768px) {
          .participant-bubbles-grid {
            grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
            gap: 15px;
            padding: 10px;
          }

          .participant-bubble-card {
            padding: 12px;
          }

          .participant-avatar-container {
            width: 70px;
            height: 70px;
          }

          .participant-avatar {
            width: 60px;
            height: 60px;
          }

          .participant-bubbles-title {
            font-size: 2rem;
          }

          .participant-bubbles-subtitle {
            font-size: 1.2rem;
          }
        }

        @media (max-width: 480px) {
          .participant-bubbles-grid {
            grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
            gap: 12px;
          }

          .participant-avatar-container {
            width: 60px;
            height: 60px;
          }

          .participant-avatar {
            width: 50px;
            height: 50px;
          }

          .participant-username {
            font-size: 0.9rem;
          }
        }
      `}</style>

      {show && (
        <div className="participant-bubbles-container">
          <div className="participant-bubbles-header">
            <h1 className="participant-bubbles-title">Participant Bubbles</h1>
            <div className="participant-bubbles-subtitle">
              Live participant join display
              {effectiveSessionCode && (
                <div className="participant-bubbles-session-code">
                  Session: {effectiveSessionCode}
                </div>
              )}
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="participant-count">
              Joined Players ({visibleParticipants.length})
            </div>
          </div>

          {visibleParticipants.length === 0 ? (
            <div className="empty-state">
              No participants have joined yet...
            </div>
          ) : (
            <div className="participant-bubbles-grid">
              {visibleParticipants.map((participant, index) => {
                const name = participant?.username || participant?.name || 'Unknown';
                const avatarData = getUserProfileData(name, participant?.avatar_id);
                
                return (
                  <div key={participant.id || index} className="participant-bubble-card">
                    <div className="participant-avatar-container">
                      {avatarData.type === "image" ? (
                        <img 
                          src={avatarData.src} 
                          alt="avatar" 
                          className="participant-avatar"
                        />
                      ) : (
                        <img 
                          src={avatarData.src} 
                          alt="avatar" 
                          className="participant-avatar"
                        />
                      )}
                    </div>
                    <h3 className="participant-username" title={name}>
                      {name}
                    </h3>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
}
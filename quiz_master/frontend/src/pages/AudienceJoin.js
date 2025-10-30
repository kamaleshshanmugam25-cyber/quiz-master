import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../config";
import axios from "axios";
import logo from "../assets/logo.png";
import { useProfile } from "../context/ProfileContext";
import { AVATARS } from "../assets/Avatar";

export default function AudienceJoin() {
  const profile = useProfile();
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState(profile?.selectedAvatar ?? 0); // Default to first avatar
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [profileImage, setProfileImage] = useState(profile?.profileImage ?? null); // data URL for chosen profile image
  const [showSetProfile, setShowSetProfile] = useState(false);
  // Modal avatar selection state
  const [modalSelectedAvatar, setModalSelectedAvatar] = useState(profile?.selectedAvatar ?? 0);
  const [currentSlide, setCurrentSlide] = useState(0);
  const avatarScrollRef = useRef(null);
  // Mutually exclusive profile selection
  const [profileType, setProfileType] = useState(null); // 'image' | 'avatar' | null
  const [loading, setLoading] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameValid, setUsernameValid] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Helper function to check if there's an active session (heartbeat-based) for this session
  const checkIfActiveSession = (sessionCode) => {
    try {
      // Only check for active session heartbeats, not stored session pairs
      const allKeys = Object.keys(localStorage);
      const activeSessionKeys = allKeys.filter(key => 
        key.startsWith(`active_session_${sessionCode}_`) && key.includes('_')
      );
      
      // Check if any of these active sessions have fresh heartbeats
      for (const key of activeSessionKeys) {
        try {
          const sessionData = localStorage.getItem(key);
          if (sessionData) {
            const parsed = JSON.parse(sessionData);
            const lastSeen = Number(parsed?.lastSeen || 0);
            // Consider active if heartbeat is fresh (<10s)
            if (lastSeen > 0 && (Date.now() - lastSeen) < 10000) {
              return true;
            }
          }
        } catch {}
      }
      
      return false;
    } catch {
      return false;
    }
  };

  // Extract session code from URL parameters
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (codeFromUrl) {
      setSessionId(codeFromUrl.toUpperCase());
    }
  }, [searchParams]);

  // If no code present, redirect to code entry page
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (!codeFromUrl) {
      navigate('/join');
    }
    // Check if there's an active session for this session
    if (codeFromUrl) {
      try {
        const hasActiveSession = checkIfActiveSession(codeFromUrl.toUpperCase());
        if (hasActiveSession) {
          navigate(`/already-joined?code=${encodeURIComponent(codeFromUrl.toUpperCase())}`);
        }
      } catch {}
    }
  }, [searchParams, navigate]);

  // Check username availability
  const checkUsernameAvailability = async (username, sessionCode) => {
    if (!username.trim() || !sessionCode.trim()) {
      setUsernameError("");
      setUsernameValid(false);
      return;
    }

    setIsCheckingUsername(true);
    setUsernameError("");

    try {
      const response = await axios.get(
        apiUrl(`api/session/${encodeURIComponent(sessionCode)}/check-username/${encodeURIComponent(username.trim())}/`)
      );
      
      if (response.data.available) {
        setUsernameError("");
        setUsernameValid(true);
      } else {
        setUsernameError(response.data.message || "Username is already taken");
        setUsernameValid(false);
      }
    } catch (error) {
      if (error.response?.status === 404) {
        setUsernameError("Invalid session code");
        setUsernameValid(false);
      } else {
        setUsernameError("Error checking username availability");
        setUsernameValid(false);
      }
    } finally {
      setIsCheckingUsername(false);
    }
  };

  // Debounced username checking
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (username.trim() && sessionId.trim()) {
        checkUsernameAvailability(username, sessionId);
      } else {
        setUsernameError("");
        setUsernameValid(false);
      }
    }, 500); // 500ms delay

    return () => clearTimeout(timeoutId);
  }, [username, sessionId]);

  const join = async () => {
    if (!username.trim() || !sessionId.trim()) {
      alert("Please provide both username and session ID");
      return;
    }

    if (!usernameValid) {
      alert("Please choose a unique username before joining");
      return;
    }
    
    // Single-tab guard: if another tab for this user+session has a fresh heartbeat, block
    try {
      const sessionKey = `active_session_${sessionId.trim()}_${username.trim()}`;
      const raw = localStorage.getItem(sessionKey);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const lastSeen = Number(parsed?.lastSeen || 0);
          if (lastSeen > 0 && (Date.now() - lastSeen) < 5000) {
            alert("You already have this session open in another tab. Please use your original tab.");
            navigate(`/already-joined?code=${encodeURIComponent(sessionId.trim())}`);
            return;
          }
        } catch {}
      }
    } catch {}
    
    setLoading(true);
    try {
      // First check if quiz has already started
      const sessionResponse = await axios.get(apiUrl(`api/session/${sessionId}/`));
      const sessionData = sessionResponse.data;
      
      if (sessionData.started) {
        // Check if user is already a participant
        const isParticipant = sessionData.participants && 
          sessionData.participants.some(p => p.username === username.trim());
        
        if (!isParticipant) {
          alert("The quiz has already started. New participants cannot join.");
          setLoading(false);
          return;
        }
      }

      const response = await axios.post(apiUrl(`api/join/${encodeURIComponent(sessionId)}/`), {
        username: username.trim(),
        avatar_id: selectedAvatar
      });
      
      if (response.data) {
        sessionStorage.setItem("playerName", username.trim());
        sessionStorage.setItem(`playerName_${sessionId.trim()}`, username.trim());
        sessionStorage.setItem("sessionId", sessionId.trim());
        sessionStorage.setItem("selectedAvatar", selectedAvatar.toString());
        sessionStorage.setItem(`selectedAvatar_${sessionId.trim()}`, selectedAvatar.toString());

 // Persist chosen profile image if any (and sync to global context)
 if (profileImage) {
   try {
     sessionStorage.setItem("profileImage", profileImage);
     sessionStorage.setItem(`profileImage_${sessionId.trim()}`, profileImage);
     sessionStorage.setItem(`profileImage_${sessionId.trim()}_${username.trim()}` , profileImage);
     localStorage.setItem(`profileImage_${sessionId.trim()}_${username.trim()}` , profileImage);
   } catch {}
   profile?.setProfileImage?.(profileImage, { sessionCode: sessionId.trim() });
 } else {
   // If no image, ensure avatar selection is reflected globally
   profile?.setSelectedAvatar?.(selectedAvatar, { sessionCode: sessionId.trim() });
 }

// ✅ persist playerName in localStorage too
localStorage.setItem(`playerName_${sessionId.trim()}`, username.trim());
// also persist avatar by user for consistency
localStorage.setItem(`selectedAvatar_${sessionId.trim()}_${username.trim()}`, String(selectedAvatar));

        // Create a per-session device token to prevent re-entry from URL
        try {
          const tokenKey = `joined_token_${sessionId.trim()}`;
          // Use a stable token based on time and random to avoid collisions; content not validated server-side
          if (!localStorage.getItem(tokenKey)) {
            localStorage.setItem(tokenKey, `${Date.now()}_${Math.random().toString(36).slice(2)}`);
          }
        } catch {}

        // Store username+session pair for rejoin validation
        try {
          const sessionPairKey = `joined_session_${sessionId.trim()}_${username.trim()}`;
          const sessionPairData = JSON.stringify({
            sessionCode: sessionId.trim(),
            username: username.trim(),
            joinedAt: Date.now(),
            avatarId: selectedAvatar,
            profileImage: profileImage
          });
          localStorage.setItem(sessionPairKey, sessionPairData);
        } catch {}

        // Mark this tab as active for this session+username (Lobby will maintain heartbeat)
        try {
          const sessionKey = `active_session_${sessionId.trim()}_${username.trim()}`;
          const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`;
          const payload = JSON.stringify({ tabId, lastSeen: Date.now() });
          localStorage.setItem(sessionKey, payload);
        } catch {}
        
        // Notify audience displays and result pages to refresh
        try {
          window.dispatchEvent(new CustomEvent('profile:updated', { detail: { username: username.trim(), sessionCode: sessionId.trim() } }));
        } catch {}

        navigate(`/lobby/${encodeURIComponent(sessionId)}`);
      }
    } catch (error) {
      if (error.response?.status === 404) {
        alert("Invalid session ID. Please check and try again.");
      } else if (error.response?.status === 409) {
        setUsernameError(error.response.data.error || "Username is already taken");
        setUsernameValid(false);
        alert(error.response.data.error || "Username is already taken, please choose another.");
      } else {
        alert("Failed to join session. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  

  return (
    <div style={{
      minHeight: "100vh",
      maxHeight: "100vh",
      overflowY: "auto",
      WebkitOverflowScrolling: "touch",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "var(--admin-side-bg)",
      backgroundSize: "400% 400%",
      animation: "gradientShift 8s ease infinite",
      padding: "4vw"
    }}>
      <div style={{
        background: "#fff",
        padding: 32,
        borderRadius: 20,
        boxShadow: "0 20px 60px rgba(0,0,0,0.15), 0 8px 25px rgba(0,0,0,0.1)",
        textAlign: "center",
        width: "90%",
        maxWidth: 400,
        transition: "all 0.3s ease",
        transform: "scale(1)",
        cursor: "default"
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "scale(1.02)";
        e.currentTarget.style.boxShadow = "0 25px 80px rgba(0,0,0,0.2), 0 12px 35px rgba(0,0,0,0.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "scale(1)";
        e.currentTarget.style.boxShadow = "0 20px 60px rgba(0,0,0,0.15), 0 8px 25px rgba(0,0,0,0.1)";
      }}>
        {/* Logo */}
        <div style={{
          width: "80px",
          height: "80px",
          borderRadius: "50%",
          overflow: "hidden",
          margin: "0 auto 16px",
          boxShadow: "0 8px 25px rgba(0,0,0,0.15)"
        }}>
          <img src={logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        
        <h1 style={{ 
          marginTop: 0, 
          marginBottom: 16, 
          color: "#1d1d1f",
          fontSize: "1.8rem",
          fontWeight: "700",
        }}>Join Quiz Event</h1>
        <p style={{ 
          marginBottom: 32, 
          color: "#666",
          fontSize: "0.9rem",
        }}>Enter your details to join the quiz</p>
        
        <div style={{ marginBottom: 20 }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }}>
          <input
            type="text"
            placeholder="Enter your nice name!"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{
              width: "100%",
              padding: "16px 20px",
              borderRadius: 12,
              border: usernameError ? "2px solid #ef4444" : usernameValid ? "2px solid #10b981" : "2px solid #e1e5e9",
              fontSize: 16,
             boxSizing: "border-box",
             transition: "all 0.3s ease",
             outline: "none",
              backgroundColor: usernameError ? "#fef2f2" : usernameValid ? "#f0fdf4" : "#fafbfc"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
            onFocus={(e) => {
              if (!usernameError && !usernameValid) {
                e.target.style.borderColor = "var(--admin-button)";
                e.target.style.backgroundColor = "#fff";
                e.target.style.boxShadow = "0 0 0 3px rgba(139, 92, 246, 0.1)";
              }
            }}
            onBlur={(e) => {
              if (!usernameError && !usernameValid) {
                e.target.style.borderColor = "#e1e5e9";
                e.target.style.backgroundColor = "#fafbfc";
                e.target.style.boxShadow = "none";
              }
            }}
          />
          {/* Username validation feedback */}
          {username.trim() && (
            <div style={{ 
              marginTop: 8, 
              fontSize: 14, 
              display: "flex", 
              alignItems: "center", 
              gap: 8 
            }}>
              {isCheckingUsername ? (
                <>
                  <div style={{ 
                    width: 16, 
                    height: 16, 
                    border: "var(--admin-link) 2px solid ", 
                    borderTop: "2px solid transparent", 
                    borderRadius: "50%", 
                    animation: "spin 1s linear infinite" 
                  }} />
                  <span style={{ color: "#6b7280" }}>Checking availability...</span>
                </>
              ) : usernameError ? (
                <>
                  <span style={{ color: "#ef4444", fontSize: 16 }}>✗</span>
                  <span style={{ color: "#ef4444" }}>{usernameError}</span>
                </>
              ) : usernameValid ? (
                <>
                  <span style={{ color: "#10b981", fontSize: 16 }}>✓</span>
                  <span style={{ color: "#10b981" }}>Username is available</span>
                </>
              ) : null}
            </div>
          )}
        </div>

        {/* Set Profile toggle */}
        <button
          type="button"
          onClick={() => { if (!profileType) setShowSetProfile(true); }}
          style={{
            width: "100%",
            padding: "16px 20px",
            borderRadius: 16,
            border: "2px solid #8B5CF6",
            background: showSetProfile ? "#8B5CF6" : "#fff",
            color: showSetProfile ? "#fff" : "#8B5CF6",
            fontWeight: 700,
            cursor: profileType ? "default" : "pointer",
            transition: "all 0.3s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 16,
            boxShadow: "0 4px 12px rgba(139, 92, 246, 0.15)",
            transform: "scale(1)",
            marginBottom: 16
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.02)";
            e.currentTarget.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.25)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow = "0 4px 12px rgba(139, 92, 246, 0.15)";
          }}
        >
          {profileType === 'avatar' ? (
            <>
              <span>Selected Avatar</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "1px solid #E5E7EB",
                  background: "#fff",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.08)"
                }}>
                  <img src={`${process.env.PUBLIC_URL}${AVATARS[(selectedAvatar || 0) % AVATARS.length]}`} alt={`Avatar ${(selectedAvatar || 0) + 1}`} style={{ width: 40, height: 40, objectFit: "cover" }} />
                </span>
              </span>
            </>
          ) : profileType === 'image' ? (
            <>
              <span>Selected Avatar</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "1px solid #E5E7EB",
                  background: "#fff",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.08)"
                }}>
                  <img src={profileImage || ''} alt="Selected" style={{ width: 40, height: 40, objectFit: "cover" }} />
                </span>
              </span>
            </>
          ) : (
            <span>Set Profile</span>
          )}
        </button>

        {/* Options Popup (modal) */}
        {showSetProfile && !showAvatarPicker && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
            <div style={{ background: "#fff", borderRadius: 16, width: "90%", maxWidth: 560, boxShadow: "0 20px 60px rgba(0,0,0,0.3)", padding: 16 }}>
              <div style={{ textAlign: "center", color: "#1d1d1f", marginBottom: 8, fontWeight: 700 }}>Set Profile</div>
              {/* Choose Image */}
              <div style={{ marginBottom: 12, textAlign: "left" }}>
                <label
                  htmlFor="aj-profile-image-input"
                  style={{
                    width: "100%",
                    padding: "16px 20px",
                    borderRadius: 16,
                    border: "var(--admin-button) 2px solid",
                    background: "#fff",
                    color: "var(--admin-button)",
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: 16,
                    boxShadow: "0 4px 12px rgba(139, 92, 246, 0.15)",
                    transform: "scale(1)"
                  }}
                >
                  <span>Choose Image</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    {profileImage && (
                      <span style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        overflow: "hidden",
                        border: "1px solid #E5E7EB",
                        background: "#fff",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.08)"
                      }}>
                        <img src={profileImage} alt="Selected" style={{ width: 40, height: 40, objectFit: "cover" }} />
                      </span>
                    )}
                  </span>
                </label>
                <input
                  id="aj-profile-image-input"
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files && e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = String(reader.result || "");
                      setProfileImage(dataUrl);
                      setProfileType('image');
                      profile?.setProfileImage?.(dataUrl, { sessionCode: sessionId.trim() });
                      profile?.refreshProfile?.();
                      setShowSetProfile(false);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </div>
              {/* OR */}
              <div style={{ textAlign: "center", color: "#6b7280", fontWeight: 600, margin: "8px 0 12px 0" }}>OR</div>
              {/* Select Avatar trigger */}
              {profileType !== 'image' && (
              <button
                type="button"
                onClick={() => { setModalSelectedAvatar(selectedAvatar || 0); setCurrentSlide(0); setShowAvatarPicker(true); }}
                style={{
                  width: "100%",
                  padding: "16px 20px",
                  borderRadius: 16,
                  border: "var(--admin-button) 2px solid ",
                  background: showSetProfile ? "var(--admin-button)" : "#fff",
                  color: showSetProfile ? "#fff" : "var(--admin-button)",
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 16,
                  boxShadow: "0 4px 12px rgba(139, 92, 246, 0.15)",
                  transform: "scale(1)"
                }}
              >
                <span style={{ fontSize: "16px" }}>Select Avatar</span>
              </button>
              )}
            </div>
          </div>
        )}

        {showAvatarPicker && (() => {
            
            // Previous/Next now scroll the list by one viewport height
            const goPrev = () => {
              const el = avatarScrollRef.current;
              if (!el) return;
              el.scrollTo({ top: Math.max(0, el.scrollTop - el.clientHeight), behavior: 'smooth' });
            };
            const goNext = () => {
              const el = avatarScrollRef.current;
              if (!el) return;
              el.scrollTo({ top: el.scrollTop + el.clientHeight, behavior: 'smooth' });
            };

            // Touch swipe (mobile) support -> vertical scroll
            let touchStartY = 0;
            let touchEndY = 0;
            const onTouchStart = (e) => { touchStartY = e.changedTouches[0].clientY; };
            const onTouchEnd = (e) => {
              touchEndY = e.changedTouches[0].clientY;
              const dy = touchEndY - touchStartY;
              if (Math.abs(dy) > 40) {
                if (dy < 0) goNext(); else goPrev();
              }
            };

            return (
              <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
                <div style={{ background: "#fff", borderRadius: 16, width: "90%", maxWidth: 560, boxShadow: "0 20px 60px rgba(0,0,0,0.3)", padding: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <div style={{ fontWeight: 700, color: "#1d1d1f" }}>Select an Avatar</div>
                    <button type="button" onClick={() => setShowAvatarPicker(false)} style={{ border: "1px solid #e5e7eb", background: "#fff", color: "#6b7280", fontWeight: 600, cursor: "pointer", borderRadius: 9999, padding: "4px 10px", fontSize: 12 }}>Close Profile Options</button>
                  </div>
                  <div style={{ textAlign: "center", color: "#6b7280", marginBottom: 8 }}>Choose one avatar and press Save. You can slide left/right.</div>

                  <div style={{ position: "relative", overflow: "hidden", padding: 8 }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                    {/* Scrollable list keeping same avatar sizing */}
                    <div ref={avatarScrollRef} style={{ maxHeight: 240, overflowY: 'auto', paddingRight: 4 }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
                        {AVATARS.map((avatar, index) => {
                          const isSelected = modalSelectedAvatar === index;
                          return (
                            <div key={index} onClick={() => setModalSelectedAvatar(index)} style={{ cursor: "pointer", border: isSelected ? "2px solid #f59e0b" : "2px solid #e1e5e9", borderRadius: 12, padding: 8, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", background: isSelected ? "#fef3c7" : "#fff", transition: "all 0.2s ease" }}>
                              <div style={{ width: 56, height: 56, borderRadius: "50%", overflow: "hidden", border: "2px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
                                <img src={`${process.env.PUBLIC_URL}${avatar}`} alt={`Avatar ${index + 1}`} style={{ width: 40, height: 40, objectFit: "contain" }} />
                              </div>
                              <div style={{ marginTop: 6, fontSize: 12, color: "#374151", fontWeight: 600 }}>{`Avatar ${index + 1}`}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
                      <button type="button" onClick={goPrev} style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff", color: "#374151", fontWeight: 600, cursor: "pointer", fontSize: 12 }}>Previous</button>
                      <button type="button" onClick={goNext} style={{ padding: "6px 10px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff", color: "#374151", fontWeight: 600, cursor: "pointer", fontSize: 12 }}>Next</button>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 16 }}>
                    <button type="button" onClick={() => { setSelectedAvatar(modalSelectedAvatar); setProfileImage(null); setProfileType('avatar'); profile?.setSelectedAvatar?.(modalSelectedAvatar, { sessionCode: sessionId.trim() }); setShowAvatarPicker(false); setShowSetProfile(false); }} style={{ padding: "10px 16px", borderRadius: 12, border: "none", background: "#8B5CF6", color: "#fff", fontWeight: 700, cursor: "pointer", boxShadow: "0 6px 20px rgba(139, 92, 246, 0.25)" }}>Save</button>
                  </div>
                </div>
              </div>
            );
          })()}
          
               
        <button
          onClick={join}
          disabled={loading || !usernameValid || isCheckingUsername}
          style={{
            width: "100%",
            padding: "18px 24px",
            borderRadius: 16,
            border: "none",
            background: loading || !usernameValid || isCheckingUsername ? "#ccc" : "var(--admin-link)",
            color: "#fff",
            fontWeight: 700,
            cursor: loading || !usernameValid || isCheckingUsername ? "not-allowed" : "pointer",
            fontSize: 16,
            boxShadow: loading || !usernameValid || isCheckingUsername ? "none" : "0 8px 25px rgba(139, 92, 246, 0.3)",
            transition: "all 0.3s ease",
            transform: "scale(1)"
          }}
          onMouseEnter={(e) => {
            if (!loading && usernameValid && !isCheckingUsername) {
              e.currentTarget.style.transform = "scale(1.02)";
              e.currentTarget.style.boxShadow = "0 12px 35px rgba(139, 92, 246, 0.4)";
            }
          }}
          onMouseLeave={(e) => {
            if (!loading && usernameValid && !isCheckingUsername) {
              e.currentTarget.style.transform = "scale(1)";
              e.currentTarget.style.boxShadow = "0 8px 25px rgba(139, 92, 246, 0.3)";
            }
          }}
          onTouchStart={(e) => { if (!loading && usernameValid && !isCheckingUsername) { e.preventDefault(); join(); } }}
        >
          {loading ? "Joining..." : isCheckingUsername ? "Checking..." : !usernameValid ? "Choose a unique username" : "Join Event"}
        </button>
        
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: "14px 24px",
            marginTop: 16,
            borderRadius: 16,
            border: "var(--admin-button) 2px solid ",
            background: "#fff",
            color: "var(--admin-button)",
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 16,
            transition: "all 0.3s ease",
            transform: "scale(1)"
          }}
          // onMouseEnter={(e) => {
          //   e.currentTarget.style.transform = "scale(1.02)";
          //   e.currentTarget.style.background = "var(--admin-link)";
          //   e.currentTarget.style.color = "#fff";
          //   e.currentTarget.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.25)";
          // }}
          // onMouseLeave={(e) => {
          //   e.currentTarget.style.transform = "scale(1)";
          //   e.currentTarget.style.background = "#fff";
          //   e.currentTarget.style.color = "#8b5cf6";
          //   e.currentTarget.style.boxShadow = "none";
          // }}
          onTouchStart={(e) => { e.preventDefault(); navigate("/"); }}
        >
          Back to Home
        </button>
      </div>
      {/* CSS Animation for gradient and spinner */}
      <style>{`
        @keyframes gradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );  
}
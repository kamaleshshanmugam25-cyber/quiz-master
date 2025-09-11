import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiUrl } from "../config";
import axios from "axios";
import logo from "../assets/logo.png";

export default function AudienceJoin() {
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState(0); // Default to first avatar
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameValid, setUsernameValid] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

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
    // If already joined on this device, redirect immediately
    if (codeFromUrl) {
      const tokenKey = `joined_token_${codeFromUrl.toUpperCase()}`;
      try {
        const token = localStorage.getItem(tokenKey);
        if (token) {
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

// ✅ persist playerName in localStorage too
localStorage.setItem(`playerName_${sessionId.trim()}`, username.trim());

        // Create a per-session device token to prevent re-entry from URL
        try {
          const tokenKey = `joined_token_${sessionId.trim()}`;
          // Use a stable token based on time and random to avoid collisions; content not validated server-side
          if (!localStorage.getItem(tokenKey)) {
            localStorage.setItem(tokenKey, `${Date.now()}_${Math.random().toString(36).slice(2)}`);
          }
        } catch {}

        // Notify other tabs that this user is joining (single-tab restriction)
        const sessionKey = `active_session_${sessionId.trim()}_${username.trim()}`;
        const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(sessionKey, tabId);
        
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

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 50%, #ff6b9d 100%)",
      backgroundSize: "400% 400%",
      animation: "gradientShift 8s ease infinite",
      fontFamily: "'Inter', 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif"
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
          fontFamily: "'Inter', 'Poppins', sans-serif"
        }}>Join Quiz Session</h1>
        <p style={{ 
          marginBottom: 32, 
          color: "#666",
          fontSize: "0.9rem",
          fontFamily: "'Inter', 'Poppins', sans-serif"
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
              fontFamily: "'Inter', 'Poppins', sans-serif",
              transition: "all 0.3s ease",
              outline: "none",
              backgroundColor: usernameError ? "#fef2f2" : usernameValid ? "#f0fdf4" : "#fafbfc"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
            onFocus={(e) => {
              if (!usernameError && !usernameValid) {
                e.target.style.borderColor = "#8b5cf6";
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
                    border: "2px solid #8b5cf6", 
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


        {/* Avatar Selection Section */}
        <div style={{ marginBottom: 28 }}>
          <h3 style={{
            margin: "0 0 16px 0",
            color: "#1d1d1f",
            fontSize: "1.1rem",
            fontWeight: "600",
            textAlign: "left",
            fontFamily: "'Inter', 'Poppins', sans-serif"
          }}>
            Select Avatar
          </h3>

          {/* Integrated Select Avatar button with avatar and type */}
          <button
            type="button"
            onClick={() => setShowAvatarPicker((v) => !v)}
            style={{
              width: "100%",
              padding: "16px 20px",
              borderRadius: 16,
              border: "2px solid #8B5CF6",
              background: showAvatarPicker ? "#8B5CF6" : "#fff",
              color: showAvatarPicker ? "#fff" : "#8B5CF6",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontFamily: "'Inter', 'Poppins', sans-serif",
              fontSize: 16,
              boxShadow: "0 4px 12px rgba(139, 92, 246, 0.15)",
              transform: "scale(1)"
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
            {/* Left side - Button text */}
            <span style={{ fontSize: "16px" }}>
              {showAvatarPicker ? "Close Avatars" : "Select Avatar"}
            </span>
            
            {/* Right side - Avatar with type label below */}
            <div style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px"
            }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #E5E7EB",
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                overflow: "hidden"
              }}>
                <div style={{ width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {avatarOptions[selectedAvatar].svg}
                </div>
              </div>
              <span style={{
                color: showAvatarPicker ? "#fff" : "#666",
                fontSize: "0.75rem",
                fontWeight: "500",
                lineHeight: "1"
              }}>
                {avatarOptions[selectedAvatar].name}
              </span>
            </div>
          </button>

          {showAvatarPicker && (
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: "12px",
              marginTop: 20,
              maxHeight: 280,
              overflowY: "auto",
              border: "2px solid #e1e5e9",
              borderRadius: 16,
              padding: 16,
              background: "#fff",
              boxShadow: "0 8px 25px rgba(0,0,0,0.1)"
            }}>
              {avatarOptions.map((avatar) => {
                const isSelected = selectedAvatar === avatar.id;
                return (
                  <div
                    key={avatar.id}
                    onClick={() => { setSelectedAvatar(avatar.id); setShowAvatarPicker(false); }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      padding: "12px 16px",
                      borderRadius: 12,
                      cursor: "pointer",
                      border: isSelected ? "2px solid #8B5CF6" : "2px solid #e1e5e9",
                      background: isSelected ? "#F5F3FF" : "#fff",
                      transition: "all 0.3s ease",
                      transform: "scale(1)"
                    }}
                    onMouseEnter={(e) => { 
                      e.currentTarget.style.background = isSelected ? "#EEEAFD" : "#F9FAFB"; 
                      e.currentTarget.style.transform = "scale(1.02)";
                      e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)";
                    }}
                    onMouseLeave={(e) => { 
                      e.currentTarget.style.background = isSelected ? "#F5F3FF" : "#fff"; 
                      e.currentTarget.style.transform = "scale(1)";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{
                      width: 48,
                      height: 48,
                      borderRadius: "50%",
                      background: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "2px solid #e1e5e9",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                      overflow: "hidden"
                    }}>
                      <div style={{ width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {avatar.svg}
                      </div>
                    </div>
                    <div style={{ 
                      fontWeight: 600, 
                      color: "#374151",
                      fontFamily: "'Inter', 'Poppins', sans-serif",
                      fontSize: "0.95rem"
                    }}>{avatar.name}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        <button
          onClick={join}
          disabled={loading || !usernameValid || isCheckingUsername}
          style={{
            width: "100%",
            padding: "18px 24px",
            borderRadius: 16,
            border: "none",
            background: loading || !usernameValid || isCheckingUsername ? "#ccc" : "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
            color: "#fff",
            fontWeight: 700,
            cursor: loading || !usernameValid || isCheckingUsername ? "not-allowed" : "pointer",
            fontSize: 16,
            fontFamily: "'Inter', 'Poppins', sans-serif",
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
        >
          {loading ? "Joining..." : isCheckingUsername ? "Checking..." : !usernameValid ? "Choose a unique username" : "Join Session"}
        </button>
        
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: "14px 24px",
            marginTop: 16,
            borderRadius: 16,
            border: "2px solid #8b5cf6",
            background: "#fff",
            color: "#8b5cf6",
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "'Inter', 'Poppins', sans-serif",
            fontSize: 16,
            transition: "all 0.3s ease",
            transform: "scale(1)"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.02)";
            e.currentTarget.style.background = "#8b5cf6";
            e.currentTarget.style.color = "#fff";
            e.currentTarget.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.25)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.background = "#fff";
            e.currentTarget.style.color = "#8b5cf6";
            e.currentTarget.style.boxShadow = "none";
          }}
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
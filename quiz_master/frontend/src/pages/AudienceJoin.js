import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";

export default function AudienceJoin() {
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState(0); // Default to first avatar
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Extract session code from URL parameters
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (codeFromUrl) {
      setSessionId(codeFromUrl.toUpperCase());
    }
  }, [searchParams]);

  const join = async () => {
    if (!username.trim() || !sessionId.trim()) {
      alert("Please provide both username and session ID");
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post(`http://localhost:8000/api/join/${encodeURIComponent(sessionId)}/`, {
        username: username.trim()
      });
      
      if (response.data) {
        localStorage.setItem("playerName", username.trim());
        localStorage.setItem(`playerName_${sessionId.trim()}`, username.trim());
        localStorage.setItem("sessionId", sessionId.trim());
        localStorage.setItem("selectedAvatar", selectedAvatar.toString());
        localStorage.setItem(`selectedAvatar_${sessionId.trim()}`, selectedAvatar.toString());
        navigate(`/lobby/${encodeURIComponent(sessionId)}`);
      }
    } catch (error) {
      if (error.response?.status === 404) {
        alert("Invalid session ID. Please check and try again.");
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
      background: "linear-gradient(135deg,#6a11cb,#2575fc)"
    }}>
      <div style={{
        background: "#fff",
        padding: 32,
        borderRadius: 12,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        textAlign: "center",
        width: 400
      }}>
        <h1 style={{ marginTop: 0, marginBottom: 24, color: "#333" }}>Join Quiz Session</h1>
        <p style={{ marginBottom: 24, color: "#666" }}>Enter your details to join the quiz</p>
        
        <div style={{ marginBottom: 16 }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }}>
          <input
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "1px solid #ddd",
              fontSize: 16,
              boxSizing: "border-box"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
          />
        </div>
        
        <div style={{ marginBottom: 24 }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } }}>
          <input
            type="text"
            placeholder="Enter session ID"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value.toUpperCase())}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "1px solid #ddd",
              fontSize: 16,
              boxSizing: "border-box"
            }}
            onKeyPress={(e) => e.key === 'Enter' && join()}
          />
        </div>

        {/* Avatar Selection Section */}
        <div style={{ marginBottom: 24 }}>
          <h3 style={{
            margin: "0 0 12px 0",
            color: "#333",
            fontSize: "1.1rem",
            fontWeight: "600",
            textAlign: "left"
          }}>
            {/* Select Avatar */}
          </h3>

          <button
            type="button"
            onClick={() => setShowAvatarPicker((v) => !v)}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "2px solid #8B5CF6",
              background: showAvatarPicker ? "#8B5CF6" : "#fff",
              color: showAvatarPicker ? "#fff" : "#8B5CF6",
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s ease",
              marginBottom: 10
            }}
          >
            {showAvatarPicker ? "Close Avatars" : "Select Avatar"}
          </button>

          {showAvatarPicker && (
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: "8px",
              marginTop: 8,
              maxHeight: 260,
              overflowY: "auto",
              border: "1px solid #E5E7EB",
              borderRadius: 8,
              padding: 8,
              background: "#fff"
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
                      gap: 12,
                      padding: "8px 10px",
                      borderRadius: 8,
                      cursor: "pointer",
                      border: isSelected ? "2px solid #8B5CF6" : "2px solid #E5E7EB",
                      background: isSelected ? "#F5F3FF" : "#fff",
                      transition: "all 0.2s ease"
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = isSelected ? "#EEEAFD" : "#F9FAFB"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = isSelected ? "#F5F3FF" : "#fff"; }}
                  >
                    <div style={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      background: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "2px solid #E5E7EB",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
                      overflow: "hidden"
                    }}>
                      <div style={{ width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {avatar.svg}
                      </div>
                    </div>
                    <div style={{ fontWeight: 600, color: "#374151" }}>{avatar.name}</div>
                  </div>
                );
              })}
            </div>
          )}

          <p style={{
            margin: "10px 0 0 0",
            color: "#666",
            fontSize: "0.9rem",
            textAlign: "left"
          }}>
            {avatarOptions[selectedAvatar].name}
          </p>
        </div>
        
        <button
          onClick={join}
          disabled={loading}
          style={{
            width: "100%",
            padding: 14,
            borderRadius: 8,
            border: "none",
            background: loading ? "#ccc" : "#6a11cb",
            color: "#fff",
            fontWeight: 700,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 16
          }}
        >
          {loading ? "Joining..." : "Join Session"}
        </button>
        
        <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: 10,
            marginTop: 12,
            borderRadius: 8,
            border: "2px solid #6a11cb",
            background: "#fff",
            color: "#6a11cb",
            fontWeight: 700,
            cursor: "pointer"
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}
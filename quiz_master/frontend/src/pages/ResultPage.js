import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import { AVATARS } from "../assets/Avatar";
import { useRef } from "react";


export default function ResultPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [participants, setParticipants] = useState([]);
  const [session, setSession] = useState(null);
  useEffect(() => {
    const handleProfileUpdated = () => {
      // Re-fetch participants to get fresh avatar_id mappings
      try {
        axios.get(apiUrl(`api/session/${sessionCode}/participants/`)).then(r => setParticipants(r.data || []));
      } catch { }
    };
    window.addEventListener("profile:updated", handleProfileUpdated);
    return () => window.removeEventListener("profile:updated", handleProfileUpdated);
  }, [sessionCode]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [currentUsername, setCurrentUsername] = useState("");

  const getUserProfileData = (username, avatarId = 0) => {
    const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
    const session = String(sessionCode || "").trim();
    const isSelf = String(username) === String(currentUsername || "");
    if (isSelf) {
      const keys = [
        `profileImage_${session}_${currentUsername}`,
        `profileImage_${session}`,
        "profileImage"
      ];
      for (const key of keys) {
        try {
          const dataUrl = sessionStorage.getItem(key) || localStorage.getItem(key);
          if (dataUrl) return { type: "image", src: dataUrl };
        } catch {}
      }
    }
    return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${v}` };
  };

  // Avatar options - same as in Lobby.js
  const avatarOptions = [
    {
      id: 0,
      name: "Classic",
      color: "#fff56b",
      style: "classic",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="faceGradient0" cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient0" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#A0522D" />
              <stop offset="100%" stopColor="#8B4513" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient0)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="url(#hairGradient0)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="none" stroke="#654321" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <path d="M38 35 Q42 33 46 35" stroke="#654321" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#654321" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#4A90E2" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#357ABD" strokeWidth="1" />
          <path d="M40 70 Q50 68 60 70" stroke="#357ABD" strokeWidth="2" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient1" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#34495E" />
              <stop offset="100%" stopColor="#2C3E50" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient1)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="url(#hairGradient1)" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2" />
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2" />
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2" />
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#C0392B" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#C0392B" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient2" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#9B59B6" />
              <stop offset="100%" stopColor="#8E44AD" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient2)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient2)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#7D3C98" strokeWidth="0.5" />
          <circle cx="50" cy="25" r="3" fill="#F1C40F" />
          <circle cx="50" cy="25" r="3" fill="none" stroke="#D68910" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <path d="M38 35 L40 37 L42 35" stroke="#000" strokeWidth="1" />
          <path d="M56 35 L58 37 L60 35" stroke="#000" strokeWidth="1" />
          <path d="M38 35 Q42 33 46 35" stroke="#8E44AD" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#8E44AD" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#3498DB" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2980B9" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#2980B9" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#2980B9" strokeWidth="1" fill="none" />
          <path d="M40 85 Q50 83 60 85" stroke="#2980B9" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient3" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#E67E22" />
              <stop offset="100%" stopColor="#D35400" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient3)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient3)" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#BA4A00" strokeWidth="0.5" />
          <path d="M35 55 Q50 65 65 55" fill="url(#hairGradient3)" />
          <path d="M35 55 Q50 65 65 55" fill="none" stroke="#BA4A00" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <path d="M38 35 Q42 33 46 35" stroke="#E67E22" strokeWidth="2" />
          <path d="M54 35 Q58 33 62 35" stroke="#E67E22" strokeWidth="2" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#27AE60" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#1E8449" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#1E8449" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#1E8449" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient4" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#F39C12" />
              <stop offset="100%" stopColor="#E67E22" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient4)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient4)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5" />
          <path d="M30 25 Q50 30 70 25" stroke="#F1C40F" strokeWidth="3" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <circle cx="42" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2" />
          <circle cx="58" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2" />
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#C0392B" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#C0392B" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient5" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#34495E" />
              <stop offset="100%" stopColor="#2C3E50" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient5)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient5)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5" />
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="#2C3E50" />
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="none" stroke="#1B2631" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2" />
          <line x1="66" y1="40" x2="70" y2="40" stroke="#34495E" strokeWidth="2" />
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 52 60 50" fill="#2C3E50" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8E44AD" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#7D3C98" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#7D3C98" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#7D3C98" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient6" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#16A085" />
              <stop offset="100%" stopColor="#138D75" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient6)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient6)" />
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#0E6655" strokeWidth="0.5" />
          <path d="M30 20 L35 15 L40 20" fill="url(#hairGradient6)" />
          <path d="M45 18 L50 13 L55 18" fill="url(#hairGradient6)" />
          <path d="M60 20 L65 15 L70 20" fill="url(#hairGradient6)" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <rect x="38" y="35" width="8" height="4" rx="2" fill="#000" />
          <rect x="54" y="35" width="8" height="4" rx="2" fill="#000" />
          <path d="M38 35 Q42 33 46 35" stroke="#16A085" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#16A085" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#1ABC9C" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#16A085" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#16A085" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#16A085" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient7" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#F39C12" />
              <stop offset="100%" stopColor="#E67E22" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient7)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient7)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5" />
          <line x1="45" y1="20" x2="55" y2="15" stroke="#8B4513" strokeWidth="2" />
          <path d="M55 15 L60 10 L58 8 L53 13" fill="#8B4513" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <circle cx="50" cy="55" r="8" fill="#E74C3C" />
          <circle cx="45" cy="50" r="3" fill="#F1C40F" />
          <circle cx="55" cy="50" r="3" fill="#3498DB" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#F39C12" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#D68910" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#D68910" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#D68910" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient8" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#8B4513" />
              <stop offset="100%" stopColor="#654321" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient8)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient8)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#654321" strokeWidth="0.5" />
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="#E74C3C" />
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="none" stroke="#C0392B" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <path d="M38 35 Q42 33 46 35" stroke="#8B4513" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#8B4513" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="#3498DB" />
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="none" stroke="#2980B9" strokeWidth="0.5" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8B4513" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#654321" strokeWidth="1" />
          <path d="M40 75 Q50 73 60 75" stroke="#654321" strokeWidth="1" fill="none" />
          <path d="M40 80 Q50 78 60 80" stroke="#654321" strokeWidth="1" fill="none" />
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
              <stop offset="0%" stopColor="#FFE5CC" />
              <stop offset="100%" stopColor="#FFDBB4" />
            </radialGradient>
            <radialGradient id="hairGradient9" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#2C3E50" />
              <stop offset="100%" stopColor="#1B2631" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient9)" />
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient9)" />
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5" />
          <circle cx="42" cy="40" r="3" fill="#000" />
          <circle cx="58" cy="40" r="3" fill="#000" />
          <circle cx="42" cy="39" r="1" fill="#fff" />
          <circle cx="58" cy="39" r="1" fill="#fff" />
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2" />
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2" />
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2" />
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none" />
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none" />
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#34495E" />
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2C3E50" strokeWidth="1" />
          <rect x="40" y="70" width="20" height="15" fill="#ECF0F1" />
          <rect x="40" y="70" width="20" height="15" fill="none" stroke="#BDC3C7" strokeWidth="0.5" />
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="#E74C3C" />
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="none" stroke="#C0392B" strokeWidth="0.5" />
        </svg>
      )
    }
  ];

  // Determine the current player's username for highlighting
  useEffect(() => {
    try {
      const key = `playerName_${String(sessionCode || "").trim()}`;
      const fromScopedLocal = localStorage.getItem(key);
      const fromScopedSession = sessionStorage.getItem(key);
      const fromGenericLocal = localStorage.getItem("playerName");
      const fromGenericSession = sessionStorage.getItem("playerName");
      const name = (fromScopedLocal || fromScopedSession || fromGenericLocal || fromGenericSession || "").trim();
      setCurrentUsername(name);
    } catch {
      setCurrentUsername("");
    }
  }, [sessionCode]);

  useEffect(() => {
    const loadResults = async () => {
      try {
        // Check if user has joined this session
        const joinedToken = localStorage.getItem(`joined_token_${sessionCode}`);
        if (!joinedToken) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }

        const [sessionResponse, participantsResponse] = await Promise.all([
          axios.get(apiUrl(`api/session/${sessionCode}/`)),
          axios.get(apiUrl(`api/session/${sessionCode}/participants/`))
        ]);

        setSession(sessionResponse.data);
        setParticipants(participantsResponse.data);
      } catch (error) {
        console.error("Failed to load results:", error);
        setAccessDenied(true);
      } finally {
        setLoading(false);
      }
    };

    loadResults();
  }, [sessionCode]);

  if (loading) {
    return (
      <div className="min-h-[125vh] flex items-center justify-center bg-gradient-to-br from-[#6a11cb] to-[#2575fc] p-[4vw]">
        <div className="bg-white p-[clamp(1rem,3vw,2rem)] rounded-xl text-center">
          <h2 className="text-[clamp(1.1rem,4.2vw,1.5rem)]">Loading Results...</h2>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-[125vh] flex items-center justify-center bg-gradient-to-br from-[#6a11cb] to-[#2575fc] font-['Inter','Poppins',sans-serif] p-[4vw]">
        <div className="bg-white p-[clamp(1rem,3vw,2rem)] rounded-[20px] text-center shadow-[0_10px_30px_rgba(0,0,0,0.15)] w-full max-w-[420px]">
          <h2 className="m-0 mb-4 text-[#e74c3c] text-[clamp(1.1rem,4.2vw,1.5rem)]">
            Access Denied
          </h2>
          <p className="m-0 mb-6 text-[#666] leading-[1.5] text-[clamp(1rem,3.6vw,1.05rem)]">
            You need to join the session to view the results.
          </p>
          <div className="flex gap-3 flex-col">
            <button
              onClick={() => navigate(`/join/details?code=${encodeURIComponent(sessionCode)}`)}
              style={{
                width: "100%",
                padding: "14px 24px",
                borderRadius: 16,
                border: "none",
                background: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: "clamp(1rem,3.6vw,1.05rem)",
                minHeight: 48,
                boxShadow: "0 8px 25px rgba(139, 92, 246, 0.3)",
              }}
              onTouchStart={(e) => { e.preventDefault(); navigate(`/join/details?code=${encodeURIComponent(sessionCode)}`); }}
            >
              Join Session
            </button>
            <button
              onClick={() => navigate("/")}
              style={{
                width: "100%",
                padding: "12px 24px",
                borderRadius: 16,
                border: "2px solid #8b5cf6",
                background: "#fff",
                color: "#8b5cf6",
                fontWeight: 600,
                cursor: "pointer",
                fontSize: "clamp(1rem,3.6vw,1.05rem)",
                minHeight: 48,
              }}
              onTouchStart={(e) => { e.preventDefault(); navigate("/"); }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sort participants by score (highest first)
  const sortedParticipants = [...participants].sort((a, b) => b.score - a.score);

  return (
    <div className="min-h-[125vh] bg-gradient-to-br from-[#6a11cb] to-[#2575fc] p-[4vw] font-['Inter','Poppins',sans-serif]">
      <div className="results-container container max-w-[min(720px,90vw)] w-full mx-auto bg-white rounded-[20px] p-[clamp(1rem,3vw,2rem)] shadow-[0_10px_30px_rgba(0,0,0,0.15)] box-border overflow-hidden">
        <style>{``}</style>
        <div className="text-center mb-[clamp(1rem,3vw,2rem)]">
          <h1 className="m-0 mb-2 text-[#333] font-medium text-[clamp(1.3rem,4.6vw,2rem)]">Final Results</h1>
          <p className="m-0 mb-[14px] text-[#666] font-medium text-[clamp(1rem,3.6vw,1.2rem)]">
            Session ID: <strong>{sessionCode}</strong>
          </p>
          {session?.finished && (
            <p className="m-0 text-[#666] font-semibold text-[clamp(1.3rem,3.2vw,1rem)]">
              Quiz session completed
            </p>
          )}
        </div>

        <div className="border-2 border-[#e0e0e0] rounded-xl p-[clamp(1rem,3vw,1.5rem)] mb-[clamp(1rem,3vw,1.5rem)]">
          <h2 className="m-0 mb-5 text-[#333] text-[clamp(1.1rem,4.2vw,1.3rem)]">
            Final Rankings
          </h2>

          {sortedParticipants.length === 0 ? (
            <div className="text-center p-[clamp(1rem,4vw,2.5rem)] text-[#666] text-[clamp(1rem,3.6vw,1.05rem)]">
              No participants found
            </div>
          ) : (
            <div className="grid gap-[clamp(0.5rem,2.5vw,0.75rem)]">
              {sortedParticipants.map((participant, index) => {
                // Define colors for top 3 positions
                let topColor, background, borderColor, rankColor;
                if (index === 0) {
                  // Gold for 1st place
                  topColor = "linear-gradient(135deg, #FFD700, #FFA500)";
                  background = "#fff3cd";
                  borderColor = "2px solid #ffd607";
                  rankColor = "#FFD700";
                } else if (index === 1) {
                  // Silver for 2nd place
                  topColor = "linear-gradient(135deg, #C0C0C0, #A8A8A8)";
                  background = "#f8f9ff";
                  borderColor = "2px solid #C0C0C0";
                  rankColor = "#C0C0C0";
                } else if (index === 2) {
                  // Bronze for 3rd place
                  topColor = "linear-gradient(135deg, #CD7F32, #B8860B)";
                  background = "#f8f9ff";
                  borderColor = "2px solid #CD7F32";
                  rankColor = "#CD7F32";
                } else {
                  // Default for other positions
                  topColor = "transparent";
                  background = "#f8f9ff";
                  borderColor = "1px solid #e0e0e0";
                  rankColor = "#6a11cb";
                }

                const isYou = String(participant.username) === String(currentUsername || "");
                const containerShadow = isYou ? "0 0 0 3px rgba(139,92,246,0.12)" : undefined;

                return (
                  <div
                    key={participant.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "clamp(0.9rem,2.5vw,1rem) clamp(1rem,3vw,1.25rem)",
                      borderRadius: 8,
                      background: background,
                      border: borderColor,
                      position: "relative",
                      overflow: "hidden",
                      boxShadow: containerShadow
                    }}
                  >
                    {/* Top colored bar for top 3 */}
                    {index < 3 && (
                      <div style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: "4px",
                        background: topColor,
                        borderRadius: "8px 8px 0 0"
                      }} />
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: "clamp(0.5rem,2.5vw,1rem)" }}>
                      <div style={{
                        width: "clamp(44px,10vw,56px)",
                        height: "clamp(44px,10vw,56px)",
                        borderRadius: "50%",
                        background: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: index === 0 ? "3px solid #ffc107" : "2px solid #e0e0e0",
                        boxShadow: index === 0 ? "0 4px 12px rgba(255, 193, 7, 0.3)" : "0 2px 8px rgba(0,0,0,0.1)",
                        overflow: "hidden"
                      }}>
                        <div style={{
                          width: "clamp(34px,8vw,44px)",
                          height: "clamp(34px,8vw,44px)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}>
                          <img src={getUserProfileData(participant.username, participant.avatar_id).src} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                        </div>
                      </div>
                      <div>
                        <div style={{
                          width: "clamp(28px,7vw,32px)",
                          height: "clamp(28px,7vw,32px)",
                          borderRadius: "50%",
                          background: rankColor,
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 600,
                          fontSize: "clamp(12px,3.4vw,14px)",
                          marginBottom: 4
                        }}>
                          {index + 1}
                        </div>
                      </div>
                      <div>
                        <div style={{
                          fontWeight: 700,
                          color: isYou ? "#4c1d95" : "#333",
                          fontSize: "clamp(1rem,3.8vw,1.1rem)",
                          display: "flex",
                          alignItems: "center",
                          gap: 8
                        }}>
                          {participant.username}
                          {isYou && (
                            <span style={{
                              padding: "2px 8px",
                              borderRadius: 8,
                              background: "var(--admin-link)",
                              color: "#fff",
                              fontSize: "clamp(10px,2.8vw,12px)",
                              fontWeight: 700
                            }}>
                              You
                            </span>
                          )}
                        </div>
                        <div style={{
                          color: "#666",
                          fontSize: "clamp(0.85rem,3.4vw,0.95rem)"
                        }}>
                          Joined: {new Date(participant.joined_at).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right", overflowWrap: "anywhere" }}>
                      <div style={{
                        fontWeight: 700,
                        color: "#333",
                        fontSize: "clamp(1.1rem,4.4vw,1.35rem)"
                      }}>
                        {participant.score} pts
                      </div>
                      <div style={{
                        color: "#666",
                        fontSize: "clamp(0.8rem,3.2vw,0.9rem)"
                      }}>
                        Avg response: {participant.total_response_time > 0 ?
                          Math.round(participant.total_response_time / 1000) + 's' : 'N/A'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>



        <div style={{ textAlign: "center" }}>
          <button
            onClick={() => navigate("/join")}
            style={{
              padding: "16px 20px",
              borderRadius: 10,
              border: "none",
              background: "var(--admin-link)",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
              fontSize: "clamp(1rem,3.6vw,1.05rem)",
              minHeight: 48,
              width: "40%"
            }}
            onTouchStart={(e) => { e.preventDefault(); navigate("/join"); }}
          >
            Return to Join Quiz
          </button>
        </div>
      </div>
    </div>
  );
}
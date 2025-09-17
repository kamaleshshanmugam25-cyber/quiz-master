import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { QRCode } from "react-qrcode-logo";
import { FlyingEmojiContainer } from "../components/FlyingEmoji";

export default function AudienceDisplay() {
  const { sessionCode } = useParams();
  const [participants, setParticipants] = useState([]);
  const [phase, setPhase] = useState("lobby"); // lobby, question, answers, correct, leaderboard, final, quiz_finished
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [counts, setCounts] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [newPlayers, setNewPlayers] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [finalResults, setFinalResults] = useState([]);
  const [session, setSession] = useState(null);
  const [quizEnded, setQuizEnded] = useState(false);
  // Emoji reactions state
  const [emojiReactions, setEmojiReactions] = useState([]);
  // Final screen reveal sequencing state
  const [finalRevealStep, setFinalRevealStep] = useState(0); // 0:none, 1:third, 2:second, 3:first
  const [smokeFor, setSmokeFor] = useState(null); // 3,2,1 or null
  // Preload final background to avoid flash before image is ready
  const finalBgUrl = `${process.env.PUBLIC_URL}/final_bg.jpg`;
  const [finalBgReady, setFinalBgReady] = useState(false);
  const deadlineRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const previousParticipantsRef = useRef([]);
  const isFinalRef = useRef(false);
  const finalSequenceStartedRef = useRef(false);
  // Position assignment state per session to avoid overlaps and center
  const positionStateRef = useRef({});

  const computeTimeLeft = () => {
    if (!deadlineRef.current) return 0;
    const diff = Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000));
    return diff;
  };

  // Calculate positions using spaced preset positions (corners, edges, rings), avoiding center
  const calculatePosition = (index, total, _ignored = 0) => {
    // Helper: simple hash for deterministic but pseudo-random selection
    const hash = (str) => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
      }
      return Math.abs(h >>> 0);
    };

    // Build or reuse a positions pool for this session
    const getSessionPositions = () => {
      const key = String(sessionCode || "default");
      if (!positionStateRef.current[key]) {
        // Precompute spaced positions (px offsets from center). No (0,0) center.
        const positions = [];
        const add = (x, y) => positions.push({ x, y });
        // Corners
        add(-520, -280); add(520, -280); add(-520, 280); add(520, 280);
        // Edge midpoints
        add(0, -340); add(0, 340); add(-620, 0); add(620, 0);
        // Ring 1 (~200px)
        const r1 = 200;
        for (let deg = 0; deg < 360; deg += 30) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r1), Math.round(Math.sin(rad) * r1));
        }
        // Ring 2 (~300px)
        const r2 = 300;
        for (let deg = 15; deg < 360; deg += 30) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r2), Math.round(Math.sin(rad) * r2));
        }
        // Ring 3 (~420px)
        const r3 = 420;
        for (let deg = 0; deg < 360; deg += 45) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r3), Math.round(Math.sin(rad) * r3));
        }
        // Remove any near-center positions as extra safety
        const minRadius = 100;
        const safePositions = positions.filter(p => (p.x * p.x + p.y * p.y) >= (minRadius * minRadius));
        positionStateRef.current[key] = {
          positions: safePositions,
          assignedByUser: {}, // username -> index in positions
          taken: new Set(),   // indices taken
          lastCleanupId: 0
        };
      }
      return positionStateRef.current[key];
    };

    // Ensure cleanup of stale assignments (users who left)
    const cleanupAssignments = (state) => {
      try {
        const active = new Set((participants || []).map(p => String(p.username)));
        Object.keys(state.assignedByUser).forEach(u => {
          if (!active.has(u)) {
            const idx = state.assignedByUser[u];
            delete state.assignedByUser[u];
            if (typeof idx === 'number') state.taken.delete(idx);
          }
        });
      } catch {}
    };

    const sessionState = getSessionPositions();
    // Periodic cleanup (once per render call sequence)
    if (index === 0) cleanupAssignments(sessionState);

    // Resolve username for this index to assign stable position
    const username = (participants && participants[index] && participants[index].username) ? String(participants[index].username) : `guest_${index}`;

    if (typeof sessionState.assignedByUser[username] === 'number') {
      const pos = sessionState.positions[sessionState.assignedByUser[username]];
      return pos || { x: 0, y: -300 };
    }

    // Start from a hashed index then probe to next free slot
    const positions = sessionState.positions;
    if (!positions || positions.length === 0) return { x: 0, y: -300 };
    const start = hash(`${String(sessionCode || '')}::${username}`) % positions.length;
    let chosen = -1;
    for (let i = 0; i < positions.length; i++) {
      const tryIdx = (start + i) % positions.length;
      if (!sessionState.taken.has(tryIdx)) {
        chosen = tryIdx;
        break;
      }
    }
    if (chosen === -1) {
      // Fallback: if all taken, just place on an outer ring position deterministically
      chosen = start;
    }
    sessionState.assignedByUser[username] = chosen;
    sessionState.taken.add(chosen);
    const pos = sessionState.positions[chosen];
    return pos || { x: 0, y: -300 };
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

  // Avatar options - same as in Lobby.js
  const avatarOptions = [
    {
      id: 0,
      name: "Classic",
      color: "#FF6B6B",
      style: "classic",
      svg: (
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient0)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="url(#hairGradient0)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 50 70 55 L30 55 Q25 50 25 40" fill="none" stroke="#654321" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <path d="M38 35 Q42 33 46 35" stroke="#654321" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#654321" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#4A90E2"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#357ABD" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient1)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="url(#hairGradient1)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 65 60 L35 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2"/>
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient2)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient2)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#7D3C98" strokeWidth="0.5"/>
          <circle cx="50" cy="25" r="3" fill="#F1C40F"/>
          <circle cx="50" cy="25" r="3" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <path d="M38 35 L40 37 L42 35" stroke="#000" strokeWidth="1"/>
          <path d="M56 35 L58 37 L60 35" stroke="#000" strokeWidth="1"/>
          <path d="M38 35 Q42 33 46 35" stroke="#8E44AD" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#8E44AD" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#3498DB"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2980B9" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient3)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient3)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#BA4A00" strokeWidth="0.5"/>
          <path d="M35 55 Q50 65 65 55" fill="url(#hairGradient3)"/>
          <path d="M35 55 Q50 65 65 55" fill="none" stroke="#BA4A00" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <path d="M38 35 Q42 33 46 35" stroke="#E67E22" strokeWidth="2"/>
          <path d="M54 35 Q58 33 62 35" stroke="#E67E22" strokeWidth="2"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#27AE60"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#1E8449" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient4)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient4)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          <path d="M30 25 Q50 30 70 25" stroke="#F1C40F" strokeWidth="3"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <circle cx="42" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#E67E22" strokeWidth="2"/>
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#E74C3C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#C0392B" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient5)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient5)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="#2C3E50"/>
          <ellipse cx="50" cy="25" rx="20" ry="8" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="66" y1="40" x2="70" y2="40" stroke="#34495E" strokeWidth="2"/>
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 52 60 50" fill="#2C3E50"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8E44AD"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#7D3C98" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient6)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient6)"/>
          <path d="M25 40 Q25 15 50 15 Q75 15 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#0E6655" strokeWidth="0.5"/>
          <path d="M30 20 L35 15 L40 20" fill="url(#hairGradient6)"/>
          <path d="M45 18 L50 13 L55 18" fill="url(#hairGradient6)"/>
          <path d="M60 20 L65 15 L70 20" fill="url(#hairGradient6)"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <rect x="38" y="35" width="8" height="4" rx="2" fill="#000"/>
          <rect x="54" y="35" width="8" height="4" rx="2" fill="#000"/>
          <path d="M38 35 Q42 33 46 35" stroke="#16A085" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#16A085" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#1ABC9C"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#16A085" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient7)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient7)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#D68910" strokeWidth="0.5"/>
          <line x1="45" y1="20" x2="55" y2="15" stroke="#8B4513" strokeWidth="2"/>
          <path d="M55 15 L60 10 L58 8 L53 13" fill="#8B4513"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <path d="M38 35 Q42 33 46 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#F39C12" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <circle cx="50" cy="55" r="8" fill="#E74C3C"/>
          <circle cx="45" cy="50" r="3" fill="#F1C40F"/>
          <circle cx="55" cy="50" r="3" fill="#3498DB"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#F39C12"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#D68910" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient8)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="url(#hairGradient8)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L35 60 Q25 55 25 40" fill="none" stroke="#654321" strokeWidth="0.5"/>
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="#E74C3C"/>
          <path d="M25 30 Q50 25 75 30 L70 35 Q50 30 30 35 Z" fill="none" stroke="#C0392B" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <path d="M38 35 Q42 33 46 35" stroke="#8B4513" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#8B4513" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="#3498DB"/>
          <path d="M35 60 Q50 65 65 60 L60 70 Q50 65 40 70 Z" fill="none" stroke="#2980B9" strokeWidth="0.5"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#8B4513"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#654321" strokeWidth="1"/>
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
          <circle cx="50" cy="45" r="25" fill="url(#faceGradient9)"/>
          <circle cx="50" cy="45" r="25" fill="none" stroke="#E6C29A" strokeWidth="1"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="url(#hairGradient9)"/>
          <path d="M25 40 Q25 20 50 20 Q75 20 75 40 Q75 55 70 60 L30 60 Q25 55 25 40" fill="none" stroke="#1B2631" strokeWidth="0.5"/>
          <circle cx="42" cy="40" r="3" fill="#000"/>
          <circle cx="58" cy="40" r="3" fill="#000"/>
          <circle cx="42" cy="39" r="1" fill="#fff"/>
          <circle cx="58" cy="39" r="1" fill="#fff"/>
          <circle cx="42" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <circle cx="58" cy="40" r="8" fill="none" stroke="#34495E" strokeWidth="2"/>
          <line x1="50" y1="40" x2="50" y2="40" stroke="#34495E" strokeWidth="2"/>
          <path d="M38 35 Q42 33 46 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M54 35 Q58 33 62 35" stroke="#2C3E50" strokeWidth="1.5" fill="none"/>
          <path d="M50 42 Q48 45 50 48" stroke="#E6C29A" strokeWidth="1" fill="none"/>
          <path d="M40 50 Q50 55 60 50" stroke="#000" strokeWidth="1.5" fill="none"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="#34495E"/>
          <rect x="35" y="70" width="30" height="25" rx="15" fill="none" stroke="#2C3E50" strokeWidth="1"/>
          <rect x="40" y="70" width="20" height="15" fill="#ECF0F1"/>
          <rect x="40" y="70" width="20" height="15" fill="none" stroke="#BDC3C7" strokeWidth="0.5"/>
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="#E74C3C"/>
          <path d="M50 70 L45 85 L50 90 L55 85 Z" fill="none" stroke="#C0392B" strokeWidth="0.5"/>
        </svg>
      )
    }
  ];

  // Handle new player animations
  useEffect(() => {
    const currentUsernames = participants.map(p => p.username);
    const previousUsernames = previousParticipantsRef.current.map(p => p.username);
   
    // Find new players
    const newPlayerUsernames = currentUsernames.filter(username =>
      !previousUsernames.includes(username)
    );
   
    if (newPlayerUsernames.length > 0) {
      const newPlayerObjects = newPlayerUsernames.map(username => ({
        username,
        id: Date.now() + Math.random(),
        timestamp: Date.now()
      }));
     
      setNewPlayers(prev => [...prev, ...newPlayerObjects]);
     
      // Remove from newPlayers after 5 seconds
      setTimeout(() => {
        setNewPlayers(prev => prev.filter(player =>
          !newPlayerUsernames.includes(player.username)
        ));
      }, 5000);
    }
   
    previousParticipantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    // Persist final results: once phase becomes "final", keep it and ignore further updates
    if (phase === "final") {
      isFinalRef.current = true;
    }
  }, [phase]);

  // Preload the final background image as early as possible
  useEffect(() => {
    try {
      const img = new Image();
      img.src = finalBgUrl;
      if (img.complete) {
        setFinalBgReady(true);
      } else {
        img.onload = () => setFinalBgReady(true);
        img.onerror = () => setFinalBgReady(true); // fail-safe: still avoid gradient flash
      }
    } catch {}
  }, [finalBgUrl]);

  // Trigger staged reveal and smoke glow when entering final phase
  // IMPORTANT: depend only on `phase` so timers are not cleaned up when the step changes
  useEffect(() => {
    if (phase !== "final") return;
    // Prevent double-initialization (e.g., React StrictMode) of the staged reveal
    if (finalSequenceStartedRef.current) return;
    finalSequenceStartedRef.current = true;
    // Reset reveal state to ensure correct sequential order every time we enter final
    setFinalRevealStep(0);
    setSmokeFor(null);
    const STEP_MS = 3000;   // exact 3 seconds between reveals
    const SMOKE_MS = 1800;  // smoke visibility per step

    // Show 3rd place immediately
    const t1 = setTimeout(() => { setFinalRevealStep(1); setSmokeFor(3); }, 0);
    const t1c = setTimeout(() => setSmokeFor(null), SMOKE_MS);
    // After 3 seconds, show 2nd place
    const t2 = setTimeout(() => { setFinalRevealStep(2); setSmokeFor(2); }, STEP_MS);
    const t2c = setTimeout(() => setSmokeFor(null), STEP_MS + SMOKE_MS);
    // After another 3 seconds, show 1st place (winner)
    const t3 = setTimeout(() => { setFinalRevealStep(3); setSmokeFor(1); }, STEP_MS * 2);
    const t3c = setTimeout(() => setSmokeFor(null), STEP_MS * 2 + SMOKE_MS);

    return () => { clearTimeout(t1); clearTimeout(t1c); clearTimeout(t2); clearTimeout(t2c); clearTimeout(t3); clearTimeout(t3c); };
  }, [phase]);

  useEffect(() => {
    const fetchParticipants = async () => {
      try {
        const r = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
        setParticipants(r.data || []);
      } catch {}
    };

    const fetchLeaderboard = async () => {
      try {
        const r = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
        const sortedParticipants = r.data.sort((a, b) => b.score - a.score);
        setLeaderboard(sortedParticipants);
      } catch {}
    };

    const fetchFinalResults = async () => {
      try {
        const [sessionResponse, participantsResponse] = await Promise.all([
          axios.get(apiUrl(`api/session/${sessionCode}/`)),
          axios.get(apiUrl(`api/session/${sessionCode}/participants/`))
        ]);
       
        setSession(sessionResponse.data);
        const sortedParticipants = participantsResponse.data.sort((a, b) => b.score - a.score);
        setFinalResults(sortedParticipants);
      } catch (error) {
        console.error("Failed to load final results:", error);
      }
    };

    const connect = () => {
      if (isConnectingRef.current) return;
      isConnectingRef.current = true;
      const ws = new WebSocket(wsUrl(`ws/quiz/${sessionCode}/`));
      ws.onopen = () => {
        isConnectingRef.current = false;
      };
      ws.onmessage = (event) => {
        let data = null;
        try {
          if (typeof event.data === "string" && event.data.trim() !== "") data = JSON.parse(event.data);
          else if (typeof event.data === "object" && event.data) data = event.data;
        } catch { return; }
        if (!data || typeof data !== "object") return;

        // If final results are already displayed, do not process any further messages
        if (isFinalRef.current) return;

        if (data.type === "lobby_update") {
          setParticipants((data.participants || []).map(u => ({ username: u, score: 0 })));
          setQuizEnded(false); // Reset quiz ended state when returning to lobby
        } else if (data.type === "question") {
          setCurrentQuestion(data.question);
          setCounts({});
          setPhase("question");
          setQuizEnded(false); // Reset quiz ended state for new question
          deadlineRef.current = Date.now() + (Number(data.expires_in) || 5) * 1000;
          setTimeLeft(computeTimeLeft());
        } else if (data.type === "graph_update") {
          setCounts(data.counts || {});
        } else if (data.type === "question_closed") {
          setCounts(data.counts || {});
          setPhase("answers");
         
          // After 5 seconds, show correct answers
          setTimeout(() => {
            setPhase("correct");
          }, 5000);
         
          // After 10 seconds, show leaderboard
          setTimeout(() => {
            setPhase("leaderboard");
            fetchLeaderboard();
          }, 10000);
        } else if (data.type === "next_question") {
          // Don't change phase - stay on leaderboard until question is broadcasted
          // The next_question message just indicates the host moved to next question
          // but hasn't broadcasted it yet
        } else if (data.type === "next_quiz_set") {
          // Don't change phase - stay on leaderboard until question is broadcasted
          // The next_quiz_set message just indicates the host moved to next quiz set
          // but hasn't broadcasted a question yet
        } else if (data.type === "quiz_ended") {
          // Only show correct answer sequence once per quiz
          if (!quizEnded) {
            setQuizEnded(true);
            // Show correct answer first, then leaderboard
            if (data.question) {
              setCurrentQuestion(data.question);
            }
            if (data.counts) {
              setCounts(data.counts);
            }
            setPhase("correct");
           
            // After 5 seconds, show leaderboard
            setTimeout(() => {
              setPhase("leaderboard");
              fetchLeaderboard();
            }, 5000);
          }
        } else if (data.type === "session_ended") {
          // Session is completely finished - show final results immediately
          // Hard reset reveal state BEFORE first final render to avoid out-of-order flashes
          try { setFinalRevealStep(0); setSmokeFor(null); finalSequenceStartedRef.current = false; } catch {}
          setPhase("final");
          setQuizEnded(false); // Reset quiz ended state
          fetchFinalResults();
          try { wsRef.current && wsRef.current.close(1000, "final"); } catch {}
        } else if (data.type === "session_finished") {
          // Session is completely finished - show final results
          // Hard reset reveal state BEFORE first final render to avoid out-of-order flashes
          try { setFinalRevealStep(0); setSmokeFor(null); finalSequenceStartedRef.current = false; } catch {}
          setPhase("final");
          setQuizEnded(false); // Reset quiz ended state
          fetchFinalResults();
          try { wsRef.current && wsRef.current.close(1000, "final"); } catch {}
        } else if (data.type === "emoji_reaction") {
          // Handle emoji reaction from participants
          console.log("Received emoji reaction:", data);
          const newReaction = {
            id: Date.now() + Math.random(),
            emoji: data.emoji,
            username: data.username,
            timestamp: Date.now()
          };
          setEmojiReactions(prev => [...prev, newReaction]);
        }
      };
      ws.onclose = () => {
        isConnectingRef.current = false;
        setTimeout(connect, 1000);
      };
      wsRef.current = ws;
    };

    connect();
    fetchParticipants();
    const pInt = setInterval(fetchParticipants, 3000);
    const tInt = setInterval(() => setTimeLeft(computeTimeLeft()), 250);
    return () => { clearInterval(pInt); clearInterval(tInt); if (wsRef.current) wsRef.current.close(1000, "leaving"); };
  }, [sessionCode]);

  // Persist the current joined players into sessionStorage for this session and a generic key
  useEffect(() => {
    try {
      const usernames = (participants || []).map(p => String(p.username));
      const perSessionKey = `participants_${String(sessionCode || "")}`;
      try { window.sessionStorage.setItem(perSessionKey, JSON.stringify(usernames)); } catch {}
      try { window.sessionStorage.setItem('participants', JSON.stringify(usernames)); } catch {}
    } catch {}
  }, [participants, sessionCode]);

  const formatTime = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

  const renderGraph = () => {
    if (!currentQuestion) return null;
   
    const total = Object.values(counts).reduce((a,b)=>a+b,0) || 1;
   
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {currentQuestion.choices.map((c, idx) => {
          const v = counts[c.id] || 0;
          const pct = Math.round((v/total)*100);
          const isCorrect = c.is_correct;
         
          // Dynamic colors based on phase and correctness
          let barColor = "#8B5CF6";
          let borderColor = "#E5E7EB";
          let bgColor = "#fff";
          let textColor = "#374151";
         
          if (phase === "correct" || phase === "leaderboard") {
            if (isCorrect) {
              barColor = "#10B981";
              borderColor = "#10B981";
              bgColor = "#F0FDF4";
              textColor = "#065F46";
            } else {
              barColor = "#EF4444";
              borderColor = "#EF4444";
              bgColor = "#FEF2F2";
              textColor = "#991B1B";
            }
          }
         
          return (
            <div key={c.id} style={{
              border: `2px solid ${borderColor}`,
              borderRadius: 16,
              padding: 20,
              background: bgColor,
              boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
              transition: "all 0.3s ease"
            }}>
              {/* Option Label and Vote Count */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: barColor,
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "700",
                    fontSize: "1.2rem",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.15)"
                  }}>
                    {String.fromCharCode(65 + idx)}
                  </div>
                  <div>
                    <div style={{
                      fontWeight: 600,
                      fontSize: "1.1rem",
                      color: textColor,
                      marginBottom: "4px"
                    }}>
                      {phase === "question" ? "..." : c.text}
                    </div>
                    {c.image && (
                      <img
                        src={c.image}
                        alt={`Choice ${idx + 1}`}
                        style={{
                          maxWidth: "24px",
                          maxHeight: "24px",
                          borderRadius: "4px",
                          border: "1px solid #e0e0e0"
                        }}
                      />
                    )}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{
                    fontWeight: 700,
                    fontSize: "1.3rem",
                    color: textColor,
                    marginBottom: "2px"
                  }}>
                    {v} votes
                  </div>
                  <div style={{
                    fontWeight: 600,
                    fontSize: "1rem",
                    color: barColor
                  }}>
                    {pct}%
                  </div>
                </div>
              </div>
             
              {/* Progress Bar */}
              <div style={{
                background: "#F3F4F6",
                borderRadius: 12,
                height: 20,
                overflow: "hidden",
                position: "relative"
              }}>
                <div style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
                  borderRadius: 12,
                  transition: "all 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                  position: "relative",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
                }}>
                  {/* Animated shine effect */}
                  <div style={{
                    position: "absolute",
                    top: 0,
                    left: "-100%",
                    width: "100%",
                    height: "100%",
                    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)",
                    animation: "shine 2s infinite"
                  }} />
                </div>
               
              </div>
             
              {/* Correct Answer Indicator */}
              {(phase === "correct" || phase === "leaderboard") && isCorrect && (
                <div style={{
                  textAlign: "center",
                  marginTop: 12,
                  color: "#10B981",
                  fontWeight: 700,
                  fontSize: "1rem",
                  padding: "8px 16px",
                  background: "rgba(16, 185, 129, 0.1)",
                  borderRadius: "8px",
                  border: "1px solid rgba(16, 185, 129, 0.2)"
                }}>
                  ✓ CORRECT ANSWER
                </div>
              )}
            </div>
          );
        })}
       
        {/* CSS for shine animation */}
        <style>{`
          @keyframes shine {
            0% { left: -100%; }
            100% { left: 100%; }
          }
        `}</style>
      </div>
    );
  };

  const renderLeaderboard = () => {
    return (
      <div style={{
        border: "3px solid #10B981",
        borderRadius: 20,
        padding: 24,
        background: "#F0FDF4"
      }}>
        <h3 style={{
          marginTop: 0,
          color: "#10B981",
          fontSize: "1.6rem",
          fontWeight: "700",
          textAlign: "center",
          marginBottom: 20
        }}>
          🏆 LEADERBOARD
        </h3>
       
        {leaderboard.length === 0 ? (
          <div style={{ textAlign: "center", color: "#6B7280", fontSize: "1.1rem" }}>
            No participants yet
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {leaderboard.slice(0, 10).map((participant, index) => (
              <div
                key={participant.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "16px 20px",
                  borderRadius: 12,
                  background: index === 0 ? "#FEF3C7" : "#fff",
                  border: index === 0 ? "2px solid #F59E0B" : "1px solid #E5E7EB"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: index === 0 ? "#F59E0B" : "#8B5CF6",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 600,
                    fontSize: 18
                  }}>
                    {index + 1}
                  </div>
                  <div>
                    <div style={{
                      fontWeight: 600,
                      color: "#333",
                      fontSize: 18
                    }}>
                      {participant.username}
                    </div>
                    <div style={{
                      color: "#666",
                      fontSize: 14
                    }}>
                      Joined: {new Date(participant.joined_at).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{
                    fontWeight: 700,
                    color: "#333",
                    fontSize: 24
                  }}>
                    {participant.score} pts
                  </div>
                  <div style={{
                    color: "#666",
                    fontSize: 12
                  }}>
                    Avg response: {participant.total_response_time > 0 ?
                      Math.round(participant.total_response_time / 1000) + 's' : 'N/A'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderFinalResults = () => {
    const podium = finalResults.slice(0, 3);
    const first = podium[0];
    const second = podium[1];
    const third = podium[2];

    const column = (rank, person, height, offset, bg, topColor) => (
      <div style={{ position: "relative", width: 220, height, transform: `translateY(${offset}px)` }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height, borderRadius: 8, background: bg, boxShadow: "0 12px 24px rgba(0,0,0,0.35)", border: "1px solid rgba(255,255,255,0.06)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: height - 22, height: 22, borderRadius: "8px 8px 0 0", background: topColor, border: "1px solid rgba(0,0,0,0.08)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 18, borderRadius: 8, background: "linear-gradient(180deg,#fafafa 0%,#e7e7e7 60%,#d8d8d8 100%)", border: "1px solid #d2d2d2", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontSize: 52, fontWeight: 800, color: "#333", textShadow: "0 1px 0 #fff" }}>{rank}</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: height + 16, textAlign: "center" }}>
          {/* Avatar above the name */}
          {person && (
            <div style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: 8,
              width: 60,
              height: 60,
              margin: "0 auto 8px auto",
              background: "#fff",
              borderRadius: "50%",
              border: "3px solid #fff",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              overflow: "hidden"
            }}>
              <div style={{
                width: "50px",
                height: "50px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                {avatarOptions[person.avatar_id || 0]?.svg}
              </div>
            </div>
          )}
          <div style={{ color: "#fff", fontSize: 18, fontWeight: 700 }}>{person?.username || "—"}</div>
          {person && (
            <div style={{ color: "#ddd", fontSize: 14 }}>{person.score} pts</div>
          )}
        </div>
      </div>
    );

    return (
      <div style={{
        minHeight: "100vh",
        backgroundColor: "#000", // solid fallback so no purple/blue shows while loading
        backgroundImage: finalBgReady ? `url(${finalBgUrl})` : "none",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        position: "relative",
        overflow: "hidden",
        transition: "background-image 300ms ease-out"
      }}>
       
        {/* centered content container */}
        <div style={{
          position: "absolute",
          top: "70%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          display: "flex",
          zIndex: 5
        }}>
        {/* Glow smoke for current reveal */}
        {smokeFor && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 6 }}>
            <div style={{
              position: "absolute",
              top: "70%",
              left: `calc(50% + ${smokeFor === 2 ? -220 : smokeFor === 3 ? 220 : 0}px)`,
              transform: "translate(-50%, -50%)",
              width: 600,
              height: 600,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,255,255,0.35) 0%, rgba(139,92,246,0.28) 40%, rgba(0,0,0,0) 70%)",
              filter: "blur(28px)",
              mixBlendMode: "screen",
              animation: "smokeGlow 1.8s ease-out"
            }} />
          </div>
        )}

        {/* podium stage with staged reveal (3rd → 2nd → 1st) */}
          <div style={{ display: "flex", alignItems: "end", justifyContent: "center", gap: 60, height: 220 }}>
            {/* Left: 1st runner-up (rank 2) appears second */}
            {finalRevealStep >= 2 && (
              <div style={{
                opacity: 1,
                transform: "translateY(0)",
                transition: "opacity 600ms ease, transform 600ms ease"
              }}>
                {column(2, second, 120, 40, "radial-gradient(120px 20px at 50% 100%, rgba(0,0,0,0.5), rgba(0,0,0,0))", "linear-gradient(180deg,#C0C0C0,#A8A8A8)")}
              </div>
            )}
            {/* Center: Winner (rank 1) appears last */}
            {finalRevealStep >= 3 && (
              <div style={{
                opacity: 1,
                transform: "translateY(0)",
                transition: "opacity 700ms ease, transform 700ms ease"
              }}>
                {column(1, first, 170, 0, "radial-gradient(160px 24px at 50% 100%, rgba(0,0,0,0.55), rgba(0,0,0,0))", "linear-gradient(180deg,#FFD700,#FFA500)")}
              </div>
            )}
            {/* Right: 2nd runner-up (rank 3) appears first */}
            {finalRevealStep >= 1 && (
              <div style={{
                opacity: 1,
                transform: "translateY(0)",
                transition: "opacity 600ms ease, transform 600ms ease"
              }}>
                {column(3, third, 100, 55, "radial-gradient(100px 16px at 50% 100%, rgba(0,0,0,0.45), rgba(0,0,0,0))", "linear-gradient(180deg,#CD7F32,#B8860B)")}
              </div>
            )}
          </div>
        </div>

        {/* celebration overlay (confetti + sparkles + party poppers) - only when winner appears */}
        {finalRevealStep >= 3 && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 4 }}>
          {[...Array(120)].map((_, i) => {
            const leftPct = Math.random() * 100;
            const durationSec = 3 + Math.random() * 2;
            const delaySec = -(Math.random() * durationSec);
            const sizePx = 6 + Math.random() * 8;
            const rotateDeg = Math.random() * 360;
            const colors = ["#FFD700", "#FF69B4", "#7C3AED", "#10B981", "#F97316", "#3B82F6", "#C0C0C0", "#CD7F32"];
            const color = colors[i % colors.length];
            return (
              <div
                key={`conf-${i}`}
                style={{
                  position: "absolute",
                  top: -20,
                  left: `${leftPct}%`,
                  width: sizePx,
                  height: sizePx * 0.6,
                  background: color,
                  transform: `rotate(${rotateDeg}deg)`,
                  borderRadius: 2,
                  opacity: 0.9,
                  animation: `confettiFall ${durationSec}s linear ${delaySec}s infinite`
                }}
              />
            );
          })}

          {[...Array(24)].map((_, i) => {
            const leftPct = 45 + Math.random() * 10;
            const topPx = 120 + Math.random() * 120;
            const delaySec = Math.random() * 2;
            const sizePx = 4 + Math.random() * 6;
            return (
              <div
                key={`spark-${i}`}
                style={{
                  position: "absolute",
                  left: `${leftPct}%`,
                  top: topPx,
                  width: sizePx,
                  height: sizePx,
                  background: "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 70%)",
                  borderRadius: "50%",
                  filter: "blur(0.4px)",
                  animation: `sparkle 1.6s ease-in-out ${delaySec}s infinite`
                }}
              />
            );
          })}

          {[...Array(14)].map((_, i) => {
            const durationSec = 1 + Math.random() * 0.8;
            const delaySec = Math.random() * 0.6;
            const sizePx = 6 + Math.random() * 10;
            const colors = ["#FFD700", "#FF69B4", "#7C3AED", "#10B981", "#F97316", "#3B82F6", "#C0C0C0", "#CD7F32"];
            const color = colors[i % colors.length];
            return (
              <div
                key={`pop-l-${i}`}
                style={{
                  position: "absolute",
                  left: "8%",
                  bottom: 140 + (i % 3) * 6,
                  width: sizePx,
                  height: sizePx,
                  background: color,
                  borderRadius: "50%",
                  transformOrigin: "bottom left",
                  animation: `burstL ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) ${delaySec}s forwards`
                }}
              />
            );
          })}
          {[...Array(14)].map((_, i) => {
            const durationSec = 1 + Math.random() * 0.8;
            const delaySec = Math.random() * 0.6;
            const sizePx = 6 + Math.random() * 10;
            const colors = ["#FFD700", "#FF69B4", "#7C3AED", "#10B981", "#F97316", "#3B82F6", "#C0C0C0", "#CD7F32"];
            const color = colors[i % colors.length];
            return (
              <div
                key={`pop-r-${i}`}
                style={{
                  position: "absolute",
                  right: "8%",
                  bottom: 140 + (i % 3) * 6,
                  width: sizePx,
                  height: sizePx,
                  background: color,
                  borderRadius: "50%",
                  transformOrigin: "bottom right",
                  animation: `burstR ${durationSec}s cubic-bezier(0.22, 1, 0.36, 1) ${delaySec}s forwards`
                }}
              />
            );
          })}

          <style>{`
            @keyframes confettiFall {
              0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
              100% { transform: translateY(120vh) rotate(720deg); opacity: 1; }
            }
            @keyframes sparkle {
              0%, 100% { opacity: 0; transform: scale(0.6); }
              50% { opacity: 1; transform: scale(1.25); }
            }
            @keyframes burstL {
              0% { transform: translate(0,0) scale(0.8); opacity: 1; }
              100% { transform: translate(180px,-180px) scale(1.5); opacity: 0; }
            }
            @keyframes burstR {
              0% { transform: translate(0,0) scale(0.8); opacity: 1; }
              100% { transform: translate(-180px,-180px) scale(1.5); opacity: 0; }
            }
            @keyframes smokeGlow {
              0% { opacity: 0; transform: translate(-50%, -50%) scale(0.85); }
              50% { opacity: 0.9; transform: translate(-50%, -50%) scale(1.05); }
              100% { opacity: 0; transform: translate(-50%, -50%) scale(1.25); }
            }
          `}</style>
        </div>
        )}
        {/* floor reflection */}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120, background: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0))" }} />
      </div>
    );
  };

  // Final Results Screen - Full screen overlay
  if (phase === "final") {
    return renderFinalResults();
  }

  return (
    <div style={{
      minHeight:"97.3vh",
      background:"#8B5CF6",
      padding:10,
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      overflowX: "hidden"
    }}>
      <div style={{
        maxWidth:1000,
        height: 100,
        margin:"0 auto",
        background:"#fff",
        borderRadius:24,
        padding:32,
        boxShadow:"0 20px 40px rgba(0,0,0,0.15)"
      }}>
        {/* Header with Session ID and QR Code - Only show in lobby phase */}
        {phase === "lobby" && (
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:84 }}>
            <div style={{ display:"flex", flexDirection:"column", gap:4}}>
              <h1 style={{ margin:0, color:"#8B5CF6", fontSize: "2.2rem", fontWeight: "700" }}>Audience Display</h1>
              <div style={{ color:"#6B7280", fontSize: "1.1rem" }}>Session ID: <strong style={{ color: "#8B5CF6" }}>{sessionCode}</strong></div>
            </div>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center",marginTop:-20 }}>
              <QRCode value={`${window.location.origin}/join/details?code=${sessionCode}`} size={100} />
              <div  style={{ fontSize:12, color:"#6B7280" }}>Scan to join</div>
            </div>
          </div>
        )}

        <div style={{ display:"grid", gridTemplateColumns: phase === "lobby" ? "2fr 1fr" : "1fr", gap:32 }}>
          <div>
           

            {/* Question Phase - Show live voting */}
            {phase === "question" && currentQuestion && (
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                  <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600" }}>
                    Live Voting
                  </h2>
                  <div style={{
                    background: timeLeft <= 1 ? "#EF4444" : "#10B981",
                    color:"#fff",
                    padding:"12px 20px",
                    borderRadius:12,
                    fontWeight:700,
                    fontSize: "1.1rem"
                  }}>
                    {formatTime(timeLeft)}
                  </div>
                </div>
                <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                 
                  {/* Display question image if available */}
                  {currentQuestion.image && (
                    <div style={{
                      textAlign: "center",
                      marginBottom: 20,
                      padding: "16px",
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #E5E7EB"
                    }}>
                      <img
                        src={currentQuestion.image}
                        alt="Question"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "300px",
                          borderRadius: "8px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                        }}
                      />
                    </div>
                  )}
                 
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Answers Phase - Show results without highlighting */}
            {phase === "answers" && currentQuestion && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Question Results
                </h2>
                <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                 
                  {/* Display question image if available */}
                  {currentQuestion.image && (
                    <div style={{
                      textAlign: "center",
                      marginBottom: 20,
                      padding: "16px",
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #E5E7EB"
                    }}>
                      <img
                        src={currentQuestion.image}
                        alt="Question"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "300px",
                          borderRadius: "8px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                        }}
                      />
                    </div>
                  )}
                 
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Correct Phase - Show results with correct answer highlighted */}
            {phase === "correct" && currentQuestion && (
              <div style={{
                opacity: phase === "correct" ? 1 : 0,
                transform: phase === "correct" ? "translateY(0)" : "translateY(20px)",
                transition: "opacity 0.5s ease-in-out, transform 0.5s ease-in-out"
              }}>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Correct Answer Revealed
                </h2>
                <div style={{ border:"3px solid #10B981", borderRadius:20, padding:24, background: "#F0FDF4" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                 
                  {/* Display question image if available */}
                  {currentQuestion.image && (
                    <div style={{
                      textAlign: "center",
                      marginBottom: 20,
                      padding: "16px",
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #10B981"
                    }}>
                      <img
                        src={currentQuestion.image}
                        alt="Question"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "300px",
                          borderRadius: "8px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                        }}
                      />
                    </div>
                  )}
                 
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Leaderboard Phase - Show leaderboard */}
            {phase === "leaderboard" && (
              <div style={{
                opacity: phase === "leaderboard" ? 1 : 0,
                transform: phase === "leaderboard" ? "translateY(0)" : "translateY(20px)",
                transition: "opacity 0.5s ease-in-out, transform 0.5s ease-in-out"
              }}>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Waiting for Next Question
                </h2>
                {renderLeaderboard()}
              </div>
            )}

            {/* Fallback - If phase is not recognized, show leaderboard */}
            {phase !== "lobby" && phase !== "question" && phase !== "answers" && phase !== "correct" && phase !== "leaderboard" && phase !== "final" && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Waiting for Next Question
                </h2>
                {renderLeaderboard()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Joined Participants - Only show in lobby phase, positioned below the main card */}
      {phase === "lobby" && (
        <div style={{ marginTop: -45 }}>
          <h3 style={{ 
            color: "#121212ff", 
            marginTop: 0, 
            fontSize: "2rem", 
            fontWeight: "700", 
            marginBottom: 50,
            textAlign: "center" 
          }}>
            Joined Players ({participants.length})
          </h3>
         
          {/* Players Circle */}
          <div style={{
            border: "none",
            borderRadius: 20,
            padding: 28,
            background: "transparent",
            position: "relative",
            width: "100%",
            height: "450px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1,
            pointerEvents: "none",
            overflow: "hidden"
          }}>
            {/* VS Logo - Always centered */}
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 5,
              background: "#000",
              color: "#fff",
              width: 60,
              height: 60,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.2rem",
              fontWeight: "700",
              boxShadow: "0 8px 20px rgba(0,0,0,0.3)"
            }}>
              V/S
            </div>
             {/* Ripple waves around VS - visible even as participants join */}
            <>
              <div style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "60vmin",
                height: "60vmin",
                borderRadius: "50%",
                border: "3px solid rgba(255,255,255,0.55)",
                boxShadow: "0 0 0 8px rgba(255,255,255,0.08)",
                zIndex: 2,
                animation: "ripple 3.2s ease-out infinite"
              }} />
              <div style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "90vmin",
                height: "90vmin",
                borderRadius: "50%",
                border: "3px solid rgba(255,255,255,0.35)",
                boxShadow: "0 0 0 8px rgba(255,255,255,0.06)",
                zIndex: 2,
                animation: "ripple 3.2s ease-out 0.5s infinite"
              }} />
              <div style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "140vmin",
                height: "140vmin",
                borderRadius: "50%",
                border: "3px solid rgba(255,255,255,0.22)",
                boxShadow: "0 0 0 8px rgba(255,255,255,0.04)",
                zIndex: 2,
                animation: "ripple 3.2s ease-out 1s infinite"
              }} />
              <style>{`
                @keyframes ripple {
                  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.06); }
                  10% { opacity: 1; }
                  80% { opacity: 0.35; }
                  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.05); }
                }
              `}</style>
            </>

            {/* Render participants in a circle around the center */}
                    {participants.map((p, index) => {
                      const position = calculatePosition(index, participants.length, 150);
                      return (
                        <div
                          key={p.id || `${p.username}-${index}`}
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
                            transition: "all 0.3s ease"
                          }}
                        >
                          <div style={{
                            background: "#fff",
                            color: "#fff",
                            width: 50,
                            height: 50,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 6px auto",
                            fontWeight: "700",
                            fontSize: "1rem",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                            border: "2px solid #fff",
                            overflow: "hidden"
                          }}>
                            <div style={{
                              width: "40px",
                              height: "40px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center"
                            }}>
                              {avatarOptions[p.avatar_id || 0]?.svg}
                            </div>
                          </div>
                          <div style={{
                            textAlign: "center",
                            fontWeight: "600",
                            color: "#374151",
                            fontSize: "0.8rem",
                            maxWidth: "70px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap"
                          }}>
                            {p.username}
                          </div>
                        </div>
                      );
                    })}

                    {/* Animated new players */}
                    {newPlayers.map((player) => {
                      const position = calculatePosition(
                        participants.length + newPlayers.indexOf(player),
                        participants.length + newPlayers.length,
                        150
                      );
                     
            })}
          </div>

          <style>{`
            @keyframes playerJoinAnimation {
              0% {
                opacity: 0;
                transform: scale(0.8);
              }
              10% {
                opacity: 1;
                transform: scale(1);
              }
              80% {
                opacity: 1;
                transform: scale(1);
              }
              100% {
                opacity: 0;
                transform: scale(0.8);
              }
            }
          `}</style>
        </div>
      )}

      {/* Flying Emoji Reactions - Always visible */}
      <FlyingEmojiContainer 
        emojis={emojiReactions}
        onEmojiComplete={(id) => {
          // Optional: Handle emoji completion if needed
          console.log("Emoji animation completed:", id);
        }}
      />
    </div>
  );
}

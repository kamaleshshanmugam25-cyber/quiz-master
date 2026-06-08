import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { QRCode } from "react-qrcode-logo";
import { FlyingEmojiContainer } from "../components/FlyingEmoji";
import { useProfile } from "../context/ProfileContext";
import { AVATARS } from "../assets/Avatar";

export default function AudienceDisplay() {
  const { sessionCode } = useParams();
  const [participants, setParticipants] = useState([]);
  const [phase, setPhase] = useState("lobby");
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [counts, setCounts] = useState({});
  const [shuffledChoices, setShuffledChoices] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [newPlayers, setNewPlayers] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [finalResults, setFinalResults] = useState([]);
  const [session, setSession] = useState(null);
  const [quizEnded, setQuizEnded] = useState(false);
  const [emojiReactions, setEmojiReactions] = useState([]);
  const [finalRevealStep, setFinalRevealStep] = useState(0);
  const [smokeFor, setSmokeFor] = useState(null);
  const finalBgUrl = `${process.env.PUBLIC_URL}/final_bg.jpg`;
  const [finalBgReady, setFinalBgReady] = useState(false);
  const [circularAnimations, setCircularAnimations] = useState({});
  const [profileRerenderTick, setProfileRerenderTick] = useState(0);
  const animationRefs = useRef({});
  const orbitStateRef = useRef({});
  const deadlineRef = useRef(null);
  const wsRef = useRef(null);
  const participantsIntervalRef = useRef(null);
  const timeIntervalRef = useRef(null);
  const sessionStatusIntervalRef = useRef(null);
  const profileUpdatedRef = useRef(0);
  const receivedProfileImagesRef = useRef({});
  const isConnectingRef = useRef(false);
  const previousParticipantsRef = useRef([]);
  const isFinalRef = useRef(false);
  const finalSequenceStartedRef = useRef(false);
  const positionStateRef = useRef({});
  const pollingStoppedRef = useRef(false);
  const answerRevealTimeoutRef = useRef(null);
  const leaderboardTimeoutRef = useRef(null);

  const ANSWER_REVEAL_DELAY_MS = 8000;
  const CORRECT_DISPLAY_DURATION_MS = 5000;

  // Chat stream + word cloud state (host sends text; audience visualizes)
  const [chatMessages, setChatMessages] = useState([]);
  const [wordCounts, setWordCounts] = useState({});

  // Confetti animation ref
  const confettiTriggeredRef = useRef(false);

  const addToWordCloud = (text) => {
    if (!text || typeof text !== 'string') return;
    const tokens = text
      .toLowerCase()
      .replace(/[^a-z0-9\s#@\-]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter(w => !['the','and','for','you','with','this','that','are','was','were','your','our','to','of','in','on','at','is','it','be','as','by','or','an','a'].includes(w));
    if (tokens.length === 0) return;
    setWordCounts(prev => {
      const next = { ...prev };
      tokens.forEach(t => { next[t] = (next[t] || 0) + 1; });
      return next;
    });
  };

  // Local tab-to-tab fallback: listen for host messages via BroadcastChannel
  useEffect(() => {
    let bc = null;
    try {
      bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || '')}`);
      bc.onmessage = (ev) => {
        try {
          const data = ev && ev.data ? ev.data : null;
          if (!data) return;
          // If host broadcasts a start/end action, stop polling right away
          if (data.action === 'start_quiz' || data.type === 'start_quiz') {
            console.log("Quiz started via BroadcastChannel - stopping all periodic API calls");
            stopAllPolling();
           
            // Final authoritative fetch: session + participants + leaderboard
            (async () => {
              try {
                const [sessionResp, partsResp] = await Promise.all([
                  axios.get(apiUrl(`api/session/${sessionCode}/`)),
                  axios.get(apiUrl(`api/session/${sessionCode}/participants/`))
                ]);
                try { setSession(sessionResp.data); } catch {}
                try { setParticipants(partsResp.data || []); } catch {}
                try {
                  const sorted = (partsResp.data || []).slice().sort((a,b) => b.score - a.score);
                  setLeaderboard(sorted);
                } catch {}
              } catch {}
            })();
            return;
          }

          if (data.action === 'end_quiz' || data.type === 'end_quiz') {
            try { if (participantsIntervalRef.current) { clearInterval(participantsIntervalRef.current); participantsIntervalRef.current = null; } } catch {}
            try { if (timeIntervalRef.current) { clearInterval(timeIntervalRef.current); timeIntervalRef.current = null; } } catch {}
            (async () => {
              try {
                const [sessionResp, partsResp] = await Promise.all([
                  axios.get(apiUrl(`api/session/${sessionCode}/`)),
                  axios.get(apiUrl(`api/session/${sessionCode}/participants/`))
                ]);
                try { setSession(sessionResp.data); } catch {}
                try { setParticipants(partsResp.data || []); } catch {}
                try {
                  const sorted = (partsResp.data || []).slice().sort((a,b) => b.score - a.score);
                  setLeaderboard(sorted);
                } catch {}
              } catch {}
            })();
            return;
          }

          const text = (data.text || data.message || '').trim();
          if (!text) return;
          setChatMessages(prev => [...prev.slice(-19), {
            id: Date.now(),
            username: data.username || 'Host',
            message: text,
            timestamp: new Date().toLocaleTimeString()
          }]);
          addToWordCloud(text);
        } catch {}
      };
    } catch {}
    return () => { try { bc && bc.close(); } catch {} };
  }, [sessionCode]);

  const computeTimeLeft = () => {
    if (!deadlineRef.current) return 0;
    const now = Date.now();
    const deadline = deadlineRef.current;
    const diff = Math.max(0, Math.floor((deadline - now) / 1000));
    return diff;
  };

  // Calculate positions function (keep your existing implementation)
  const calculatePosition = (index, total, _ignored = 0) => {
    const hash = (str) => {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
      }
      return Math.abs(h >>> 0);
    };

    const getSessionPositions = () => {
      const key = String(sessionCode || "default");
      if (!positionStateRef.current[key]) {
        const positions = [];
        const add = (x, y) => positions.push({ x, y });
        add(-520, -280); add(520, -280); add(-520, 280); add(520, 280);
        add(0, -340); add(0, 340); add(-620, 0); add(620, 0);
        const r1 = 200;
        for (let deg = 0; deg < 360; deg += 30) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r1), Math.round(Math.sin(rad) * r1));
        }
        const r2 = 300;
        for (let deg = 15; deg < 360; deg += 30) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r2), Math.round(Math.sin(rad) * r2));
        }
        const r3 = 420;
        for (let deg = 0; deg < 360; deg += 45) {
          const rad = (deg * Math.PI) / 180;
          add(Math.round(Math.cos(rad) * r3), Math.round(Math.sin(rad) * r3));
        }
        const minRadius = 100;
        const safePositions = positions.filter(p => (p.x * p.x + p.y * p.y) >= (minRadius * minRadius));
        positionStateRef.current[key] = {
          positions: safePositions,
          assignedByUser: {},
          taken: new Set(),
          lastCleanupId: 0
        };
      }
      return positionStateRef.current[key];
    };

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
    if (index === 0) cleanupAssignments(sessionState);

    const username = (participants && participants[index] && participants[index].username) ? String(participants[index].username) : `guest_${index}`;

    if (typeof sessionState.assignedByUser[username] === 'number') {
      const pos = sessionState.positions[sessionState.assignedByUser[username]];
      return pos || { x: 0, y: -300 };
    }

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
      chosen = start;
    }
    sessionState.assignedByUser[username] = chosen;
    sessionState.taken.add(chosen);
    const pos = sessionState.positions[chosen];
    return pos || { x: 0, y: -300 };
  };

  // Orbit utilities (keep your existing implementation)
  const getSessionOrbitState = () => {
    const key = String(sessionCode || "default");
    if (!orbitStateRef.current[key]) {
      orbitStateRef.current[key] = {
        assignedByUser: {},
        takenRadii: new Set()
      };
    }
    return orbitStateRef.current[key];
  };

  const releaseOrbitForUser = (username) => {
    try {
      const state = getSessionOrbitState();
      const cfg = state.assignedByUser[username];
      if (cfg && typeof cfg.radius === 'number') state.takenRadii.delete(cfg.radius);
      delete state.assignedByUser[username];
    } catch {}
  };

  const assignOrbitForUser = (username, index) => {
    const state = getSessionOrbitState();
    if (state.assignedByUser[username]) return state.assignedByUser[username];

    const seedStr = `${String(sessionCode || '')}::${String(username)}`;
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    const hash = Math.abs(h >>> 0);

    const radii = [150, 170, 190, 210, 230, 250, 270, 290, 310, 330, 350, 370, 390];
    let rIdx = hash % radii.length;
    let chosenRadius = null;
    for (let i = 0; i < radii.length; i++) {
      const tryR = radii[(rIdx + i) % radii.length];
      if (!state.takenRadii.has(tryR)) { chosenRadius = tryR; break; }
    }
    if (chosenRadius == null) chosenRadius = radii[rIdx];
    state.takenRadii.add(chosenRadius);

    const phase = ((hash % 360) * Math.PI) / 180;
    const speed = 12000 + (hash % 5000);

    const cfg = { radius: chosenRadius, phase, speed };
    state.assignedByUser[username] = cfg;
    return cfg;
  };

  // Circular motion animation functions (keep your existing implementation)
  const startCircularAnimation = (username, index) => {
    const orbit = assignOrbitForUser(username, index);
    const radius = orbit.radius;
    const duration = orbit.speed;
    const startAngle = orbit.phase;
   
    const animate = (startTime) => {
      const elapsed = Date.now() - startTime;
      const progress = (elapsed % duration) / duration;
      const angle = startAngle + (progress * 2 * Math.PI);
     
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
     
      setCircularAnimations(prev => {
        const currentPos = prev[username];
        if (!currentPos || Math.abs(currentPos.x - x) > 0.5 || Math.abs(currentPos.y - y) > 0.5) {
          return {
            ...prev,
            [username]: { x, y, angle }
          };
        }
        return prev;
      });
     
      if (animationRefs.current[username]) {
        animationRefs.current[username] = requestAnimationFrame(() => animate(startTime));
      }
    };
   
    setTimeout(() => {
      if (animationRefs.current[username]) {
        const startTime = Date.now();
        animationRefs.current[username] = requestAnimationFrame(() => animate(startTime));
      }
    }, 1000);
  };

  const stopCircularAnimation = (username) => {
    if (animationRefs.current[username]) {
      cancelAnimationFrame(animationRefs.current[username]);
      delete animationRefs.current[username];
    }
    setCircularAnimations(prev => {
      const newAnimations = { ...prev };
      delete newAnimations[username];
      return newAnimations;
    });
    releaseOrbitForUser(username);
  };

  // Confetti Animation Classes
  class ConfettiParticle {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.size = Math.random() * 8 + 4;
      this.speedY = Math.random() * -15 - 10;
      this.speedX = Math.random() * 10 - 5;
      this.gravity = 0.5;
      this.friction = 0.99;
      this.opacity = 1;
      this.rotation = Math.random() * 360;
      this.rotationSpeed = Math.random() * 10 - 5;
      this.color = this.getRandomColor();
      this.shape = Math.random() > 0.5 ? 'square' : 'circle';
      this.wobble = Math.random() * 2;
      this.wobbleSpeed = Math.random() * 0.1 + 0.05;
    }

    getRandomColor() {
      const colors = [
        '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
        '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
        '#F8B739', '#52C41A', '#FF85C0', '#36CFC9'
      ];
      return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
      this.speedY += this.gravity;
      this.speedX *= this.friction;
      this.speedY *= 0.99;
     
      this.x += this.speedX;
      this.y += this.speedY;
     
      this.wobble += this.wobbleSpeed;
      this.x += Math.sin(this.wobble) * 0.5;
     
      this.rotation += this.rotationSpeed;
     
      if (this.y > window.innerHeight + 50) {
        this.opacity -= 0.02;
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.translate(this.x, this.y);
      ctx.rotate((this.rotation * Math.PI) / 180);

      if (this.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
      } else {
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
      }

      ctx.restore();
    }

    isDead() {
      return this.opacity <= 0 || this.y > window.innerHeight + 100;
    }
  }

  class RibbonParticle {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.width = Math.random() * 15 + 8;
      this.height = Math.random() * 40 + 30;
      this.speedY = Math.random() * -12 - 8;
      this.speedX = Math.random() * 8 - 4;
      this.gravity = 0.4;
      this.rotation = Math.random() * 360;
      this.rotationSpeed = Math.random() * 15 - 7.5;
      this.opacity = 1;
      this.color = this.getRandomColor();
      this.wobble = Math.random() * Math.PI * 2;
      this.wobbleSpeed = Math.random() * 0.08 + 0.03;
    }

    getRandomColor() {
      const colors = [
        '#FF1744', '#00E676', '#2979FF', '#FFD600',
        '#E040FB', '#00BCD4', '#FF6E40', '#76FF03'
      ];
      return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
      this.speedY += this.gravity;
      this.speedX *= 0.98;
      this.speedY *= 0.99;
     
      this.x += this.speedX;
      this.y += this.speedY;
     
      this.wobble += this.wobbleSpeed;
      this.x += Math.sin(this.wobble) * 0.8;
     
      this.rotation += this.rotationSpeed;
      this.rotationSpeed *= 0.99;
     
      if (this.y > window.innerHeight + 50) {
        this.opacity -= 0.02;
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.translate(this.x, this.y);
      ctx.rotate((this.rotation * Math.PI) / 180);

      const gradient = ctx.createLinearGradient(
        -this.width / 2, -this.height / 2,
        this.width / 2, this.height / 2
      );
      gradient.addColorStop(0, this.color);
      gradient.addColorStop(1, this.adjustBrightness(this.color, -30));

      ctx.fillStyle = gradient;
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

      ctx.restore();
    }

    adjustBrightness(color, amount) {
      const hex = color.replace('#', '');
      const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
      const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
      const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    isDead() {
      return this.opacity <= 0 || this.y > window.innerHeight + 100;
    }
  }

  class WinnerConfetti {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.particles = [];
      this.animationFrame = null;
      this.isActive = false;
    }

    init() {
      if (this.canvas) return;

      this.canvas = document.createElement('canvas');
      this.canvas.style.position = 'fixed';
      this.canvas.style.top = '0';
      this.canvas.style.left = '0';
      this.canvas.style.width = '100%';
      this.canvas.style.height = '100%';
      this.canvas.style.pointerEvents = 'none';
      this.canvas.style.zIndex = '9999';
      document.body.appendChild(this.canvas);

      this.ctx = this.canvas.getContext('2d');
      this.resize();

      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    createBurst(x, y, count, useRibbons = false) {
      for (let i = 0; i < count; i++) {
        if (useRibbons && Math.random() > 0.6) {
          this.particles.push(new RibbonParticle(x, y));
        } else {
          this.particles.push(new ConfettiParticle(x, y));
        }
      }
    }

    createWinnerEffect() {
      this.particles = [];
     
      // Multiple bursts from bottom
      const positions = [
        { x: window.innerWidth * 0.2, delay: 0 },
        { x: window.innerWidth * 0.5, delay: 100 },
        { x: window.innerWidth * 0.8, delay: 50 },
        { x: window.innerWidth * 0.35, delay: 150 },
        { x: window.innerWidth * 0.65, delay: 120 }
      ];

      positions.forEach(pos => {
        setTimeout(() => {
          this.createBurst(pos.x, window.innerHeight, 40, true);
        }, pos.delay);
      });

      // Continuous smaller bursts for 3 seconds
      const interval = setInterval(() => {
        if (!this.isActive) {
          clearInterval(interval);
          return;
        }
        const x = Math.random() * window.innerWidth;
        this.createBurst(x, window.innerHeight, 15, Math.random() > 0.5);
      }, 200);

      setTimeout(() => clearInterval(interval), 3000);
    }

    animate() {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const particle = this.particles[i];
        particle.update();
        particle.draw(this.ctx);

        if (particle.isDead()) {
          this.particles.splice(i, 1);
        }
      }

      if (this.particles.length > 0 || this.isActive) {
        this.animationFrame = requestAnimationFrame(() => this.animate());
      } else {
        this.cleanup();
      }
    }

    start() {
      this.init();
      this.isActive = true;
      this.createWinnerEffect();
      this.animate();

      setTimeout(() => {
        this.isActive = false;
      }, 3500);
    }

    cleanup() {
      if (this.animationFrame) {
        cancelAnimationFrame(this.animationFrame);
        this.animationFrame = null;
      }
     
      setTimeout(() => {
        if (this.particles.length === 0 && this.canvas && this.canvas.parentNode) {
          this.canvas.parentNode.removeChild(this.canvas);
          this.canvas = null;
          this.ctx = null;
        }
      }, 500);
    }
  }

  // Confetti trigger function
  const triggerWinnerConfetti = () => {
    if (confettiTriggeredRef.current) return;
   
    confettiTriggeredRef.current = true;
    const confettiInstance = new WinnerConfetti();
    confettiInstance.start();
   
    // Reset after animation completes
    setTimeout(() => {
      confettiTriggeredRef.current = false;
    }, 4000);
  };

  // Effects (keep your existing implementation)
  useEffect(() => {
    const currentUsernames = participants.map(p => p.username);
    const previousUsernames = previousParticipantsRef.current.map(p => p.username);
   
    const newPlayerUsernames = currentUsernames.filter(username =>
      !previousUsernames.includes(username)
    );
   
    const leftPlayerUsernames = previousUsernames.filter(username =>
      !currentUsernames.includes(username)
    );
   
    if (newPlayerUsernames.length > 0) {
      const newPlayerObjects = newPlayerUsernames.map(username => ({
        username,
        id: Date.now() + Math.random(),
        timestamp: Date.now()
      }));
     
      setNewPlayers(prev => [...prev, ...newPlayerObjects]);
     
      setTimeout(() => {
        setNewPlayers(prev => prev.filter(player =>
          !newPlayerUsernames.includes(player.username)
        ));
      }, 5000);
    }

    newPlayerUsernames.forEach((username, index) => {
      const participantIndex = participants.findIndex(p => p.username === username);
      if (participantIndex !== -1) {
        animationRefs.current[username] = true;
        startCircularAnimation(username, participantIndex);
      }
    });

    leftPlayerUsernames.forEach(username => {
      stopCircularAnimation(username);
    });
   
    previousParticipantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    if (phase === "final") {
      isFinalRef.current = true;
    }
  }, [phase]);

  useEffect(() => {
    try {
      const img = new Image();
      img.src = finalBgUrl;
      if (img.complete) {
        setFinalBgReady(true);
      } else {
        img.onload = () => setFinalBgReady(true);
        img.onerror = () => setFinalBgReady(true);
      }
    } catch {}
  }, [finalBgUrl]);

  useEffect(() => {
    if (phase !== "final") return;
    if (finalSequenceStartedRef.current) return;
    finalSequenceStartedRef.current = true;
    setFinalRevealStep(0);
    setSmokeFor(null);
    const STEP_MS = 3000;
    const SMOKE_MS = 1800;

    const t1 = setTimeout(() => { setFinalRevealStep(1); setSmokeFor(3); }, 0);
    const t1c = setTimeout(() => setSmokeFor(null), SMOKE_MS);
    const t2 = setTimeout(() => { setFinalRevealStep(2); setSmokeFor(2); }, STEP_MS);
    const t2c = setTimeout(() => setSmokeFor(null), STEP_MS + SMOKE_MS);
    const t3 = setTimeout(() => { setFinalRevealStep(3); setSmokeFor(1); }, STEP_MS * 2);
    const t3c = setTimeout(() => setSmokeFor(null), STEP_MS * 2 + SMOKE_MS);

    return () => { clearTimeout(t1); clearTimeout(t1c); clearTimeout(t2); clearTimeout(t2c); clearTimeout(t3); clearTimeout(t3c); };
  }, [phase]);

  // Trigger confetti when 1st place is revealed
  useEffect(() => {
    if (phase === "final" && finalRevealStep >= 3 && finalResults.length > 0) {
      // Small delay to sync with the animation
      setTimeout(() => {
        triggerWinnerConfetti();
      }, 500);
    }
  }, [phase, finalRevealStep, finalResults]);
 
  useEffect(() => {
    const handleProfileUpdated = () => {
      profileUpdatedRef.current = Date.now();
      try { fetchParticipants(); } catch {}
      setProfileRerenderTick((v) => v + 1);
    };
    window.addEventListener("profile:updated", handleProfileUpdated);
    return () => window.removeEventListener("profile:updated", handleProfileUpdated);
  }, []);

  // Helpers to resolve current username and profile image/avatar consistently
  const getCurrentUsername = () => {
    try {
      const key = `playerName_${String(sessionCode || "").trim()}`;
      const fromScopedLocal = localStorage.getItem(key);
      const fromScopedSession = sessionStorage.getItem(key);
      const fromGenericLocal = localStorage.getItem("playerName");
      const fromGenericSession = sessionStorage.getItem("playerName");
      return (fromScopedLocal || fromScopedSession || fromGenericLocal || fromGenericSession || "").trim();
    } catch {
      return "";
    }
  };

  // Per-user deterministic shuffle using username, session and question id
  const shuffleChoicesForUser = (question) => {
    try {
      const choices = (question?.choices || []).slice();
      const username = getCurrentUsername() || "anon";
      const sessionKey = String(sessionCode || "");
      const qid = String(question?.id || "");
      const seedStr = `${username}::${sessionKey}::${qid}`;
      let seed = 0;
      for (let i = 0; i < seedStr.length; i++) {
        seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
      }
      const rng = () => {
        // LCG parameters
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = choices[i];
        choices[i] = choices[j];
        choices[j] = tmp;
      }
      return choices;
    } catch {
      return (question?.choices || []).slice();
    }
  };

  const getUserProfileData = (username, avatarId = 0) => {
    const current = getCurrentUsername();
    const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
    const session = String(sessionCode || "").trim();

    // Check broadcast images first (works for all users on audience display)
    if (receivedProfileImagesRef.current[username]) {
      return { type: "image", src: receivedProfileImagesRef.current[username] };
    }

    // Only attempt to read local custom image for the current device's user
    if (String(username) === String(current)) {
      const storageKeys = [
        `profileImage_${session}_${current}`,
        `profileImage_${session}`,
        "profileImage"
      ];
      try {
        // Debug logging as requested
        // eslint-disable-next-line no-console
        console.log("GET PROFILE DATA FOR:", username, "SESSION:", session);
        // eslint-disable-next-line no-console
        console.log("Checking keys:", storageKeys);
        storageKeys.forEach((key) => {
          const sessionVal = sessionStorage.getItem(key);
          const localVal = localStorage.getItem(key);
          // eslint-disable-next-line no-console
          console.log(`Key ${key}: session=`, !!sessionVal, "local=", !!localVal);
        });
      } catch {}

      for (const key of storageKeys) {
        try {
          const dataUrl = sessionStorage.getItem(key) || localStorage.getItem(key);
          if (dataUrl) return { type: "image", src: dataUrl };
        } catch {}
      }
    }

    return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${v}` };
  };

  const fetchParticipants = async () => {
    // Don't fetch if polling has been stopped
    if (pollingStoppedRef.current) {
      console.log("Polling stopped - skipping participants fetch");
      return;
    }
   
    try {
      console.log("Fetching participants...");
      const r = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
      setParticipants(r.data || []);
    } catch {}
  };

  const stopAllPolling = () => {
    console.log("Stopping all periodic API calls");
    pollingStoppedRef.current = true;
   
    try {
      if (participantsIntervalRef.current) {
        clearInterval(participantsIntervalRef.current);
        participantsIntervalRef.current = null;
      }
    } catch {}
    try {
      if (timeIntervalRef.current) {
        clearInterval(timeIntervalRef.current);
        timeIntervalRef.current = null;
      }
    } catch {}
    try {
      if (sessionStatusIntervalRef.current) {
        clearInterval(sessionStatusIntervalRef.current);
        sessionStatusIntervalRef.current = null;
      }
    } catch {}
  };

  useEffect(() => {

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

    const fetchSessionStatus = async () => {
      // Don't check if polling has been stopped
      if (pollingStoppedRef.current) {
        console.log("Polling stopped - skipping session status check");
        return;
      }
     
      try {
        console.log("Checking session status...");
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`));
        const sessionData = response.data;
        setSession(sessionData);
       
        // If session has started, stop all polling immediately
        if (sessionData.started) {
          console.log("Session started - stopping all periodic API calls");
          stopAllPolling();
         
          // Perform final fetch to sync state before stopping
          try {
            fetchParticipants();
            fetchLeaderboard();
          } catch {}
        }
      } catch (error) {
        console.error("Failed to check session status:", error);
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

        if (isFinalRef.current) return;

        // When host starts the quiz, stop polling the participants API to
        // avoid extra API traffic — the WS will drive updates from now on.
        if (data && (data.action === 'start_quiz' || data.type === 'start_quiz')) {
          console.log("Quiz started via WebSocket - stopping all periodic API calls");
          stopAllPolling();
         
          // Perform a final authoritative fetch to sync state (session + participants + leaderboard)
          try {
            // fetchParticipants and fetchLeaderboard are defined in this scope
            fetchParticipants();
            fetchLeaderboard();
            // Also fetch the session info
            axios.get(apiUrl(`api/session/${sessionCode}/`)).then(res => {
              try { setSession(res.data); } catch {}
            }).catch(() => {});
          } catch {}
          // Don't return; allow other handlers to process this message if needed
        }

        if (data.type === "lobby_update") {
          setParticipants((data.participants || []).map(u => ({ username: u, score: 0 })));
          setQuizEnded(false);
        } else if (data.type === "question") {
          if (answerRevealTimeoutRef.current) {
            clearTimeout(answerRevealTimeoutRef.current);
            answerRevealTimeoutRef.current = null;
          }
          if (leaderboardTimeoutRef.current) {
            clearTimeout(leaderboardTimeoutRef.current);
            leaderboardTimeoutRef.current = null;
          }
          setCurrentQuestion(data.question);
          try { setShuffledChoices(shuffleChoicesForUser(data.question)); } catch {}
          setCounts({});
          setPhase("question");
          setQuizEnded(false);
          // Set the initial time directly from the expires_in value
          const initialTime = Number(data.expires_in) || 5;
          setTimeLeft(initialTime);
          deadlineRef.current = Date.now() + initialTime * 1000;
          console.log("Question started with timer:", initialTime, "seconds");
        } else if (data.type === "graph_update") {
          setCounts(data.counts || {});
        } else if (data.type === "question_closed") {
          setCounts(data.counts || {});
          setPhase("answers");
          setTimeLeft(0); // Stop the timer when question closes
          deadlineRef.current = null; // Clear the deadline
          if (answerRevealTimeoutRef.current) {
            clearTimeout(answerRevealTimeoutRef.current);
          }
          if (leaderboardTimeoutRef.current) {
            clearTimeout(leaderboardTimeoutRef.current);
          }

          answerRevealTimeoutRef.current = setTimeout(() => {
            setPhase("correct");
            try {
              wsRef.current && wsRef.current.send(JSON.stringify({ action: 'correct_revealed' }));
            } catch {}

            leaderboardTimeoutRef.current = setTimeout(() => {
              setPhase("leaderboard");
              fetchLeaderboard();
              try {
                wsRef.current && wsRef.current.send(JSON.stringify({ action: 'leaderboard_shown' }));
              } catch {}
            }, CORRECT_DISPLAY_DURATION_MS);
          }, ANSWER_REVEAL_DELAY_MS);
        } else if (data.type === "correct_revealed") {
          if (answerRevealTimeoutRef.current) {
            clearTimeout(answerRevealTimeoutRef.current);
            answerRevealTimeoutRef.current = null;
          }
          if (leaderboardTimeoutRef.current) {
            clearTimeout(leaderboardTimeoutRef.current);
          }
          setPhase("correct");
          if (data.counts) {
            setCounts(data.counts);
          }

          leaderboardTimeoutRef.current = setTimeout(() => {
            setPhase("leaderboard");
            fetchLeaderboard();
            try {
              wsRef.current && wsRef.current.send(JSON.stringify({ action: 'leaderboard_shown' }));
            } catch {}
          }, CORRECT_DISPLAY_DURATION_MS);
        } else if (data.type === "next_question") {
          // Don't change phase
          setTimeLeft(0); // Reset timer for next question
          deadlineRef.current = null; // Clear the deadline
        } else if (data.type === "next_quiz_set") {
          // Don't change phase
        } else if (data.type === "quiz_ended") {
          if (answerRevealTimeoutRef.current) {
            clearTimeout(answerRevealTimeoutRef.current);
            answerRevealTimeoutRef.current = null;
          }
          if (leaderboardTimeoutRef.current) {
            clearTimeout(leaderboardTimeoutRef.current);
            leaderboardTimeoutRef.current = null;
          }
          if (!quizEnded) {
            setQuizEnded(true);
            setTimeLeft(0); // Stop the timer when quiz ends
            deadlineRef.current = null; // Clear the deadline
            if (data.question) {
              setCurrentQuestion(data.question);
            }
            if (data.counts) {
              setCounts(data.counts);
            }
            setPhase("correct");

            leaderboardTimeoutRef.current = setTimeout(() => {
              setPhase("leaderboard");
              fetchLeaderboard();
              try {
                wsRef.current && wsRef.current.send(JSON.stringify({ action: 'leaderboard_shown' }));
              } catch {}
            }, CORRECT_DISPLAY_DURATION_MS);
          }
        } else if (data.type === "session_ended") {
          try { setFinalRevealStep(0); setSmokeFor(null); finalSequenceStartedRef.current = false; } catch {}
          setPhase("final");
          setQuizEnded(false);
          fetchFinalResults();
          try { wsRef.current && wsRef.current.close(1000, "final"); } catch {}
        } else if (data.type === "session_finished") {
          try { setFinalRevealStep(0); setSmokeFor(null); finalSequenceStartedRef.current = false; } catch {}
          setPhase("final");
          setQuizEnded(false);
          fetchFinalResults();
          try { wsRef.current && wsRef.current.close(1000, "final"); } catch {}
        } else if (data.type === "profile_image_update") {
          if (data.username && data.image_data) {
            receivedProfileImagesRef.current[data.username] = data.image_data;
            setProfileRerenderTick((v) => v + 1);
          }
        } else if (data.type === "emoji_reaction") {
          const newReaction = {
            id: Date.now() + Math.random(),
            emoji: data.emoji,
            username: data.username,
            timestamp: Date.now()
          };
          setEmojiReactions(prev => [...prev, newReaction]);
        } else if (data.type === "chat_message" || data.action === "chat_message" || (data.username && (data.text || data.message))) {
          const text = (data && (data.text || data.message)) || "";
          const newMessage = {
            id: Date.now(),
            username: data.username || 'Host',
            message: text,
            timestamp: data.timestamp || new Date().toLocaleTimeString()
          };
          setChatMessages(prev => [...prev.slice(-19), newMessage]); // Keep last 20
          addToWordCloud(text);
        }
      };
      ws.onclose = () => {
        isConnectingRef.current = false;
        setTimeout(connect, 1000);
      };
      wsRef.current = ws;
    };

    const clearPhaseTimers = () => {
      if (answerRevealTimeoutRef.current) {
        clearTimeout(answerRevealTimeoutRef.current);
        answerRevealTimeoutRef.current = null;
      }
      if (leaderboardTimeoutRef.current) {
        clearTimeout(leaderboardTimeoutRef.current);
        leaderboardTimeoutRef.current = null;
      }
    };

    connect();
    fetchParticipants();
    fetchSessionStatus(); // Initial session status check
  
    // Set up polling intervals
    participantsIntervalRef.current = setInterval(fetchParticipants, 3000);
    timeIntervalRef.current = setInterval(() => {
      // Only update timer if there's an active deadline
      if (!deadlineRef.current) {
        setTimeLeft(0);
        return;
      }
      // Use deadline-based calculation for accurate timing
      const computedTime = computeTimeLeft();
      const newTime = computedTime <= 0 ? 0 : computedTime;
      setTimeLeft(newTime);
      console.log("Timer update:", newTime, "seconds remaining");
    }, 1000);
  
    // Add session status polling to detect when quiz starts
    sessionStatusIntervalRef.current = setInterval(fetchSessionStatus, 2000);
    return () => {
      try { if (participantsIntervalRef.current) { clearInterval(participantsIntervalRef.current); participantsIntervalRef.current = null; } } catch {}
      try { if (timeIntervalRef.current) { clearInterval(timeIntervalRef.current); timeIntervalRef.current = null; } } catch {}
      try { if (sessionStatusIntervalRef.current) { clearInterval(sessionStatusIntervalRef.current); sessionStatusIntervalRef.current = null; } } catch {}
      if (wsRef.current) wsRef.current.close(1000, "leaving");
      Object.keys(animationRefs.current).forEach(username => {
        stopCircularAnimation(username);
      });
      clearPhaseTimers();
    };
  }, [sessionCode]);

  // Audience display is receive-only for messages; host emits messages.

  const formatTime = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

  const renderGraph = () => {
    if (!currentQuestion) return null;

    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
    const colorPalette = ['#8B5CF6', '#EAB308', '#3B82F6', '#F59E0B', '#6366F1', '#D946EF', '#F43F5E', '#FB7185'];

    return (
     <div class="grid grid-cols-[repeat(2,1fr)] grid-rows-[repeat(2,1fr)] gap-y-[10px] gap-x-[25px] grid-flow-row">
        {(shuffledChoices.length ? shuffledChoices : currentQuestion.choices).map((c, idx) => {
          const v = counts[c.id] || 0;
          const pct = Math.round((v / total) * 100);
          const isCorrect = c.is_correct;

          let barColor = colorPalette[idx % colorPalette.length];
          let borderColor = "border-gray-200";
          let bgColor = "bg-white";
          let textColor = "text-gray-700";

          if (phase === "correct" || phase === "leaderboard") {
            if (isCorrect) {
              barColor = "#10B981";
              borderColor = "border-green-500";
              bgColor = "bg-green-50";
              textColor = "text-green-800";
            } else {
              barColor = "#EF4444";
              borderColor = "border-red-500";
              bgColor = "bg-red-50";
              textColor = "text-red-800";
            }
          }

          return (
            <div key={c.id} className={`border-2 rounded-2xl p-4 sm:p-5 shadow-sm transition-all duration-300 ${borderColor} ${bgColor}`}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center font-bold text-sm sm:text-lg shadow-md text-white"
                    style={{ background: barColor }}
                  >
                    {String.fromCharCode(65 + idx)}
                  </div>
                  <div>
                    <div className={`font-bold text-xl sm:text-2xl mb-1 ${textColor}`}>
                      {phase === "question" ? "..." : c.text}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-bold text-lg sm:text-xl mb-1 ${textColor}`}>
                    {v} votes
                  </div>
                  <div className="font-semibold text-sm sm:text-base" style={{ color: barColor }}>
                    {pct}%
                  </div>
                </div>
              </div>

              <div className="bg-gray-100 rounded-xl h-4 sm:h-5 overflow-hidden relative">
                <div
                  className="h-full rounded-xl transition-all duration-600 ease-in-out relative shadow-sm"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`
                  }}
                >
                  <div className="absolute top-0 left-[-100%] w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shine" />
                </div>
              </div>

              {(phase === "correct" || phase === "leaderboard") && isCorrect && (
                <div className="text-center mt-3 text-green-600 font-bold text-sm sm:text-base py-2 bg-green-50 rounded-lg border border-green-200">
                  ✓ CORRECT ANSWER
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Updated renderAnswerReveal function to match quiz display grid style
const renderAnswerReveal = () => {
  if (!currentQuestion) return null;

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const correctCount = (currentQuestion.choices || [])
    .filter(c => c.is_correct)
    .reduce((sum, c) => sum + (counts[c.id] || 0), 0);

  return (
    <div className="max-w-6xl mx-auto px-6">
      {/* Header */}
      <div className="text-center mb-3 p-4 bg-white rounded-xl border border-gray-200">
       
        <div className="text-xl text-gray-800 font-medium">{currentQuestion.text}</div>
      </div>

      {/* Answers Grid - Using same grid layout as quiz display */}
      <div className="grid grid-cols-2 gap-6">
        {(shuffledChoices.length ? shuffledChoices : currentQuestion.choices).map((choice, index) => {
          const votes = counts[choice.id] || 0;
          const percentage = Math.round((votes / total) * 100);
          const isCorrect = choice.is_correct;
          const letter = String.fromCharCode(65 + index);

          return (
            <div
              key={choice.id}
              className={`
                border-2 rounded-2xl p-6 transition-all duration-700
                ${isCorrect
                  ? 'border-green-500 bg-green-50 shadow-lg'
                  : 'border-gray-200 bg-white'
                }
                hover:shadow-md
              `}
            >
              <div className="flex flex-col h-full">
                {/* Option Header */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    {/* Option Letter */}
                    <div className={`
                      w-10 h-10 rounded-full flex items-center justify-center
                      font-bold text-lg shadow-sm
                      ${isCorrect
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-700'
                      }
                    `}>
                      {letter}
                    </div>
                   
                    {/* Option Text */}
                    <div className={`
                      text-xl font-bold
                      ${isCorrect ? 'text-green-800' : 'text-gray-800'}
                    `}>
                      {choice.text}
                    </div>
                  </div>

                  {/* Correct Badge */}
                  {isCorrect && (
                    <div className="bg-green-500 text-white text-sm font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      CORRECT
                    </div>
                  )}
                </div>

                {/* Vote Information */}
                <div className="mt-auto">
                  <div className="flex justify-between items-center mb-3">
                    <div className={`
                      text-sm font-medium
                      ${isCorrect ? 'text-green-700' : 'text-gray-600'}
                    `}>
                      {votes} vote{votes !== 1 ? 's' : ''}
                    </div>
                    <div className={`
                      text-2xl font-bold
                      ${isCorrect ? 'text-green-600' : 'text-purple-600'}
                    `}>
                      {percentage}%
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div
                      className={`
                        h-full rounded-full transition-all duration-700 ease-out
                        ${isCorrect
                          ? 'bg-green-500'
                          : 'bg-purple-500'
                        }
                      `}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Stats */}
      <div className="mt-8 text-center">
        <div className="inline-flex items-center space-x-8 bg-white/10 rounded-2xl px-8 py-4 border border-white/20 backdrop-blur-sm">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{total}</div>
            <div className="text-sm text-white/70">Total Votes</div>
          </div>
          <div className="w-px h-8 bg-white/20"></div>
          <div className="text-center">
            <div className="text-2xl font-bold text-white">
              {correctCount}
            </div>
            <div className="text-sm text-white/70">Correct Answers</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// In AudienceDisplay.js - Replace the renderLeaderboard function
const renderLeaderboard = () => {
  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-6 shadow-2xl border border-white/20">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-2">
          🏆 LEADERBOARD
        </h2>
        <div className="w-24 h-1 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full mx-auto"></div>
      </div>

      {leaderboard.length > 0 ? (
        <div className="space-y-4">
          {/* Top 3 Podium */}
          {leaderboard.slice(0, 3).map((participant, index) => {
            const profileData = getUserProfileData(participant.username, participant.avatar_id || 0);
            return (
              <div
                key={participant.id}
                className={`relative p-6 rounded-2xl border-2 transform transition-all duration-300 ${
                  index === 0 ? "bg-gradient-to-r from-yellow-500 to-yellow-400 border-yellow-300 shadow-2xl" :
                  index === 1 ? "bg-gradient-to-r from-gray-500 to-gray-400 border-gray-300 shadow-xl" :
                  "bg-gradient-to-r from-orange-500 to-orange-400 border-orange-300 shadow-lg"
                }`}
              >
                {/* Rank Badge */}
                <div className={`absolute -top-3 -left-3 w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shadow-lg ${
                  index === 0 ? "bg-yellow-500" :
                  index === 1 ? "bg-gray-500" :
                  "bg-orange-500"
                }`}>
                  {index === 0 ? "1" : index === 1 ? "2" : "3"}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {/* Profile Image */}
                    <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center overflow-hidden border-2 border-white/50 shadow-lg flex-shrink-0">
                      {profileData.type === "image" ? (
                        <img
                          src={profileData.src}
                          alt="Profile"
                          className="w-full h-full object-cover"
                          key={profileRerenderTick}
                        />
                      ) : (
                        <div className="w-10 h-10 flex items-center justify-center">
                          <img
                            src={profileData.src}
                            alt="Avatar"
                            className="w-full h-full object-contain"
                            key={profileRerenderTick}
                          />
                        </div>
                      )}
                    </div>
                   
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-bold text-lg ${
                          index === 0 ? "text-white" :
                          index === 1 ? "text-white" :
                          "text-white"
                        }`}>
                          {participant.username}
                        </span>
                      </div>
                      <div className={`text-sm ${
                        index === 0 ? "text-yellow-100" :
                        index === 1 ? "text-gray-100" :
                        "text-orange-100"
                      }`}>
                        Score: {participant.score} | Avg: {participant.total_response_time > 0 ? Math.round(participant.total_response_time / 1000) : 0}s
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-2xl font-bold ${
                      index === 0 ? "text-white" :
                      index === 1 ? "text-white" :
                      "text-white"
                    }`}>
                      {participant.score}
                    </div>
                    <div className={`text-sm ${
                      index === 0 ? "text-yellow-100" :
                      index === 1 ? "text-gray-100" :
                      "text-orange-100"
                    }`}>
                      Points
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Rest of participants */}
          {leaderboard.slice(3).map((participant, index) => {
            const profileData = getUserProfileData(participant.username, participant.avatar_id || 0);
            return (
              <div
                key={participant.id}
                className="p-4 rounded-xl border-2 transition-all duration-300 bg-gray-50 border-gray-200"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {/* Profile Image */}
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center overflow-hidden border-2 border-gray-200 shadow-md flex-shrink-0">
                      {profileData.type === "image" ? (
                        <img
                          src={profileData.src}
                          alt="Profile"
                          className="w-full h-full object-cover"
                          key={profileRerenderTick}
                        />
                      ) : (
                        <div className="w-8 h-8 flex items-center justify-center">
                          <img
                            src={profileData.src}
                            alt="Avatar"
                            className="w-full h-full object-contain"
                            key={profileRerenderTick}
                          />
                        </div>
                      )}
                    </div>
                   
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-sm">
                      {index + 4}
                    </div>
                   
                    <div>
                      <div className="font-semibold text-gray-800 flex items-center gap-2">
                        {participant.username}
                      </div>
                      <div className="text-sm text-gray-500">
                        Score: {participant.score} | Avg: {participant.total_response_time > 0 ? Math.round(participant.total_response_time / 1000) : 0}s
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-gray-800 text-lg">
                      {participant.score}
                    </div>
                    <div className="text-sm text-gray-500">
                      Points
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <span className="text-2xl">👥</span>
          </div>
          <p className="text-gray-500 text-lg">No participants found</p>
        </div>
      )}
    </div>
  );
};

// Winner Announcement Design with Purple and Yellow Brush Stroke Background
const renderTournamentPodium = () => {
  const winners = finalResults.slice(0, 3);
  const first = winners[0];
  const second = winners[1];
  const third = winners[2];

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      {/* Purple and Yellow Brush Stroke Background */}
      <div className="absolute inset-0">
        {/* Base Purple Gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-purple-800 to-purple-700"></div>
       
        {/* Yellow Brush Strokes */}
        <div className="absolute inset-0 opacity-90">
          {/* Large Diagonal Brush Stroke */}
          <div className="absolute top-0 left-0 w-full h-full">
            <div className="absolute top-10 -left-20 w-96 h-64 bg-yellow-400 transform -rotate-45 opacity-70 rounded-full blur-sm"></div>
            <div className="absolute top-40 -right-32 w-80 h-48 bg-yellow-300 transform rotate-12 opacity-60 rounded-full blur-sm"></div>
            <div className="absolute bottom-20 -left-24 w-72 h-56 bg-yellow-500 transform rotate-30 opacity-80 rounded-full blur-sm"></div>
            <div className="absolute bottom-10 right-10 w-64 h-40 bg-yellow-200 transform -rotate-20 opacity-50 rounded-full blur-sm"></div>
          </div>
         
          {/* Medium Brush Strokes */}
          <div className="absolute inset-0">
            <div className="absolute top-1/4 left-1/4 w-48 h-32 bg-yellow-300 transform rotate-45 opacity-60 rounded-full blur-sm"></div>
            <div className="absolute top-1/3 right-1/4 w-40 h-28 bg-yellow-400 transform -rotate-12 opacity-70 rounded-full blur-sm"></div>
            <div className="absolute bottom-1/4 left-1/3 w-36 h-24 bg-yellow-500 transform rotate-25 opacity-80 rounded-full blur-sm"></div>
            <div className="absolute bottom-1/3 right-1/3 w-44 h-30 bg-yellow-200 transform -rotate-35 opacity-50 rounded-full blur-sm"></div>
          </div>
         
          {/* Small Accent Strokes */}
          <div className="absolute inset-0">
            <div className="absolute top-20 left-20 w-24 h-16 bg-yellow-300 transform rotate-60 opacity-40 rounded-full blur-sm"></div>
            <div className="absolute top-32 right-32 w-20 h-14 bg-yellow-400 transform -rotate-25 opacity-50 rounded-full blur-sm"></div>
            <div className="absolute bottom-32 left-32 w-28 h-18 bg-yellow-500 transform rotate-15 opacity-60 rounded-full blur-sm"></div>
            <div className="absolute bottom-20 right-20 w-22 h-15 bg-yellow-200 transform -rotate-45 opacity-40 rounded-full blur-sm"></div>
          </div>
        </div>

        {/* Halftone Dots Overlay */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-0 left-0 w-full h-full bg-radial-gradient(circle, white 1px, transparent 1px) bg-[length:20px_20px]"></div>
        </div>

        {/* Glossy Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent"></div>
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-6xl px-8">
       
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-7xl font-black text-white mb-4 drop-shadow-2xl"
              style={{ textShadow: '4px 4px 8px rgba(0,0,0,0.5)' }}>
            WINNER
          </h1>
          <div className="w-32 h-1 bg-yellow-400 mx-auto rounded-full mb-6"></div>
          <br></br>
        </div>

        {/* Winners Podium */}
        <div className="flex justify-center items-end gap-8 mt-12">
         
          {/* 2nd Place */}
          {finalRevealStep >= 2 && second && (
            <div className="transform transition-all duration-700 ease-out opacity-100">
              <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 shadow-2xl relative border-2 border-yellow-200">
                <div className="absolute -top-8 -left-8 w-20 h-20 bg-gradient-to-br from-gray-400 to-gray-600 rounded-full flex items-center justify-center shadow-2xl border-4 border-white">
                  <span className="text-white text-2xl font-black">2</span>
                </div>
                <div className="w-44 h-44 bg-gradient-to-br from-gray-100 to-gray-300 rounded-2xl border-4 border-gray-400 mb-6 flex items-center justify-center overflow-hidden shadow-lg">
                  <img
                    src={getUserProfileData(second.username, second.avatar_id).src}
                    alt="2nd place"
                    className="w-36 h-36 object-contain rounded-xl"
                  />
                </div>
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-gray-800 mb-2 truncate max-w-[180px]">
                    {second.username}
                  </h3>
                  <div className="flex items-center justify-center space-x-2 mb-3">
                    <div className="w-6 h-6 bg-yellow-500 rounded-full flex items-center justify-center">
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <p className="text-xl font-bold text-gray-700">{second.score} pts</p>
                  </div>
                  <div className="text-sm text-gray-600 font-medium">
                    Silver Medalist
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1st Place - Larger */}
          {finalRevealStep >= 3 && first && (
            <div className="transform transition-all duration-800 ease-out opacity-100 -mt-12">
              <div className="bg-white/95 backdrop-blur-md rounded-3xl p-10 shadow-2xl relative border-4 border-yellow-400">
                <div className="absolute -top-10 -left-10 w-24 h-24 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-2xl border-4 border-white">
                  <span className="text-white text-3xl font-black">1</span>
                </div>
                <div className="w-52 h-52 bg-gradient-to-br from-yellow-100 to-yellow-300 rounded-2xl border-4 border-yellow-500 mb-6 flex items-center justify-center overflow-hidden shadow-xl">
                  <img
                    src={getUserProfileData(first.username, first.avatar_id).src}
                    alt="1st place"
                    className="w-44 h-44 object-contain rounded-xl"
                  />
                </div>
                <div className="text-center">
                  <h3 className="text-3xl font-bold text-gray-900 mb-2 truncate max-w-[220px]">
                    {first.username}
                  </h3>
                  <div className="flex items-center justify-center space-x-2 mb-3">
                    <div className="w-7 h-7 bg-yellow-600 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{first.score} pts</p>
                  </div>
                  <div className="text-lg text-yellow-700 font-bold">
                    🏆 CHAMPION 🏆
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3rd Place */}
          {finalRevealStep >= 1 && third && (
            <div className="transform transition-all duration-600 ease-out opacity-100">
              <div className="bg-white/95 backdrop-blur-md rounded-3xl p-8 shadow-2xl relative border-2 border-yellow-300">
                <div className="absolute -top-8 -left-8 w-20 h-20 bg-gradient-to-br from-amber-600 to-amber-800 rounded-full flex items-center justify-center shadow-2xl border-4 border-white">
                  <span className="text-white text-2xl font-black">3</span>
                </div>
                <div className="w-44 h-44 bg-gradient-to-br from-amber-100 to-amber-300 rounded-2xl border-4 border-amber-500 mb-6 flex items-center justify-center overflow-hidden shadow-lg">
                  <img
                    src={getUserProfileData(third.username, third.avatar_id).src}
                    alt="3rd place"
                    className="w-36 h-36 object-contain rounded-xl"
                  />
                </div>
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-gray-800 mb-2 truncate max-w-[180px]">
                    {third.username}
                  </h3>
                  <div className="flex items-center justify-center space-x-2 mb-3">
                    <div className="w-6 h-6 bg-amber-600 rounded-full flex items-center justify-center">
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <p className="text-xl font-bold text-gray-700">{third.score} pts</p>
                  </div>
                  <div className="text-sm text-amber-700 font-medium">
                    Bronze Medalist
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

       
      </div>
    </div>
  );
};

  // Final Results Screen - Now using Tournament Podium
  if (phase === "final") {
    return renderTournamentPodium();
  }

  return (
<div className="bg-purple-600 overflow-hidden">
  {/* Lobby Phase Card */}
  {phase === "lobby" && (
    <div className="flex flex-row-reverse justify-center w-full h-full">
      {/* Audience Display Card - fixed width for desktop */}
      <div className="w-1/4 h-screen">
        <div className="bg-white flex flex-col w-full h-screen p-2">
          {/* Header with Session ID and QR Code */}
          <div className="flex flex-col justify-center items-center gap-4">
            <div className="flex flex-col gap-1 text-center">
              <div className="text-gray-500 text-4xl">
                Session ID: <strong className="text-purple-600">{sessionCode}</strong>
              </div>
            </div>
            <div className="flex flex-col items-center w-fit">
              <QRCode
                value={`${window.location.origin}/join/details?code=${sessionCode}`}
                size={200}
                className="w-fit"
              />
              <div className="text-2xl text-gray-500 mt-2">Scan to join</div>
            </div>

            {/* Word Cloud (from host chat stream) */}
            <div className="w-full mt-4">
              <div className="text-gray-500 text-xl font-bold mb-2 text-center">Live Keywords</div>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 h-56 overflow-hidden">
                <div className="w-full h-full relative">
                  {Object.keys(wordCounts).length === 0 ? (
                    <div className="text-center text-gray-400 mt-6">Waiting for host messages…</div>
                  ) : (
                    <div className="flex flex-wrap gap-2 content-start">
                      {Object.entries(wordCounts)
                        .sort((a,b) => b[1]-a[1])
                        .slice(0,60)
                        .map(([word,count], idx, arr) => {
                          const max = arr[0] ? arr[0][1] : 1;
                          const min = arr[arr.length-1] ? arr[arr.length-1][1] : 1;
                          const range = Math.max(1, max - min);
                          const weight = (count - min) / range; // 0..1
                          const size = 12 + Math.round(14 + 24 * weight); // 26..50px
                          const opacity = 0.55 + 0.45 * weight;
                          const color = `hsl(${260 - 60*weight}, 70%, ${50 + 10*weight}%)`;
                          return (
                            <span key={`${word}-${idx}`} className="font-bold select-none"
                              style={{ fontSize: size, color, opacity }}
                              title={`${word} ×${count}`}>
                              {word}
                            </span>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Joined Participants - takes remaining space */}
      <div className="w-full h-screen m-auto">
        <h3 className="text-white mt-0 text-2xl font-bold mb-8 text-center">
          Joined Players ({participants.length})
        </h3>
       
        {/* Players Circle */}
        <div className="relative w-full h-full flex items-center justify-center z-10 pointer-events-none overflow-hidden">
         
          {/* VS Logo - Perfectly Centered */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-black text-white w-10 h-10 rounded-full flex items-center justify-center text-base font-medium shadow-lg">
            V/S
          </div>

          {/* Ripple waves - Perfectly centered around VS */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full border-2 border-white/55 shadow-ripple z-15 animate-ripple" />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full border-2 border-white/35 shadow-ripple z-15 animate-ripple animation-delay-500" />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[480px] h-[480px] rounded-full border-2 border-white/22 shadow-ripple z-15 animate-ripple animation-delay-1000" />

          {/* Render participants */}
          {participants.map((p, index) => {
            const circularPos = circularAnimations[p.username];
            const staticPosition = calculatePosition(index, participants.length, 150);
            const position = circularPos ? circularPos : staticPosition;
           
            return (
              <div
                key={p.id || `${p.username}-${index}`}
                className="absolute top-1/2 left-1/2 z-20 transform transition-all duration-300"
                style={{
                  transform: `translate(calc(-50% + ${position.x * 0.6}px), calc(-50% + ${position.y * 0.6}px))`,
                }}
              >
                <div
                  className="bg-white w-8 h-8 rounded-full flex items-center justify-center mx-auto mb-1 shadow-lg border-2 border-white overflow-hidden transition-transform duration-300"
                  style={{
                    transform: circularPos ? `rotate(${circularPos.angle * 0.1}rad)` : "none",
                  }}
                >
                  <div className="w-6 h-6 flex items-center justify-center">
                    <img
                      src={getUserProfileData(p.username, p.avatar_id).src}
                      alt="avatar"
                      className="w-6 h-6 object-contain"
                    />
                  </div>
                </div>
                <div className="text-center font-semibold text-white text-sm max-w-20 truncate">
                  {p.username}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  )}

  {/* Other Phases Card */}
  {phase !== "lobby" && (
    <div className="h-screen flex items-center justify-center">
      <div className="w-3/4 h-screen">
        <div className="flex flex-col w-full p-5">
         
          {/* Question Phase */}
          {phase === "question" && currentQuestion && (
            <div className="h-fit">
              <div className="flex flex-row justify-between items-center gap-4 mb-5">
                <h2 className="m-0 text-white text-2xl font-semibold">
                  Live Voting
                </h2>
                <div className={`text-white px-5 py-3 rounded-xl font-bold text-lg ${
                  timeLeft <= 1 ? 'bg-red-500' : 'bg-green-500'
                }`}>
                  {formatTime(timeLeft)}
                </div>
              </div>
              <div>
                <div className="text-center mb-3 p-4 bg-white rounded-xl border border-gray-200">
                <h3 className="mt-0 text-gray-800 text-3xl font-bold mb-5">
                  {currentQuestion.text}
                </h3>
                </div>
                {currentQuestion.image && (
                  <div className="text-center mb-5 p-4 bg-white rounded-xl border border-gray-200">
                    <img
                      src={currentQuestion.image}
                      alt="Question"
                      className="max-w-full max-h-75 rounded-lg shadow-md mx-auto"
                    />
                  </div>
                )}
               
                {renderGraph()}
              </div>
            </div>
          )}

          {/* Answers Phase */}
          {phase === "answers" && currentQuestion && (
            <div>
              <h2 className="m-0 text-white text-xl font-semibold mb-5">
                Question Results
              </h2>
              <div>
                <div className="text-center mb-3 p-4 bg-white rounded-xl border border-gray-200">
                <h3 className="mt-0 text-gray-800 text-3xl font-bold mb-5">
                  {currentQuestion.text}
                </h3>
                </div>
               
                {currentQuestion.image && (
                  <div className="text-center mb-5 p-4 bg-white rounded-xl border border-gray-200">
                    <img
                      src={currentQuestion.image}
                      alt="Question"
                      className="max-w-full max-h-75 rounded-lg shadow-md mx-auto"
                    />
                  </div>
                )}
               
                {renderGraph()}
              </div>
            </div>
          )}

          {/* Correct Phase - Updated Design */}
          {phase === "correct" && currentQuestion && (
            <div className="opacity-100 transform translate-y-0 transition-all duration-500 ease-in-out">
              {renderAnswerReveal()}
            </div>
          )}

          {/* Leaderboard Phase */}
{phase === "leaderboard" && (
  <div className="opacity-100 transform translate-y-0 transition-all duration-500 ease-in-out">
    {renderLeaderboard()}
  </div>
)}

          {/* Fallback */}
          {phase !== "lobby" && phase !== "question" && phase !== "answers" && phase !== "correct" && phase !== "leaderboard" && phase !== "final" && (
            <div>
              <h2 className="m-0 text-white text-xl font-semibold mb-5">
                Waiting for Next Question
              </h2>
              {renderLeaderboard()}
            </div>
          )}
        </div>
      </div>
    </div>
  )}

  {/* Flying Emoji Reactions */}
  <FlyingEmojiContainer
    emojis={emojiReactions}
    onEmojiComplete={(id) => {
      console.log("Emoji animation completed:", id);
    }}
  />

  {/* Custom animations */}
  <style jsx>{`
    @keyframes ripple {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(0.06); }
      10% { opacity: 1; }
      80% { opacity: 0.35; }
      100% { opacity: 0; transform: translate(-50%, -50%) scale(1.05); }
    }
    @keyframes shine {
      0% { left: -100%; }
      100% { left: 100%; }
    }
    @keyframes confettiFall {
      0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
      100% { transform: translateY(120vh) rotate(720deg); opacity: 1; }
    }
    @keyframes smokeGlow {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(0.85); }
      50% { opacity: 0.9; transform: translate(-50%, -50%) scale(1.05); }
      100% { opacity: 0; transform: translate(-50%, -50%) scale(1.25); }
    }
    @keyframes slideUp {
      0% { transform: translateY(100%); opacity: 0; }
      100% { transform: translateY(0); opacity: 1; }
    }
    .shadow-ripple {
      box-shadow: 0 0 0 8px rgba(255,255,255,0.08);
    }
    .animate-slideUp {
      animation: slideUp 0.3s ease-out forwards;
    }
  `}</style>
</div>
  );
}
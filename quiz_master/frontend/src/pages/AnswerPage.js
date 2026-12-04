import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { useProfile } from "../context/ProfileContext";
import { AVATARS } from "../assets/Avatar";
import { mergeParticipants } from "../realtimeParticipants";
import { Trophy, Zap, Target, Clock } from "lucide-react";
import VideoLoader from "../components/VideoLoader";
import LiveAvatar, { usePlayerAvatarMood } from "../components/LiveAvatar";
import GameStartCountdown from "../components/GameStartCountdown";
import { isDefaultQuestionImage, resolveQuestionImageSrc } from "../utils/questionImage";
import {
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  usePlayerBackgroundTheme,
} from "../backgroundThemes";


/* ─── Playful Floating Arcade Orbs (Matches Audience Lobby) ─── */
function FloatingOrbs() {
  const dots = [
    { top: "10%", left: "12%", size: 8, tx: "10px", ty: "-14px", dur: "7s", delay: "0s", color: "#0194B4" },
    { top: "18%", left: "84%", size: 10, tx: "-12px", ty: "10px", dur: "8.5s", delay: "1s", color: "#facc15" },
    { top: "65%", left: "10%", size: 8, tx: "8px", ty: "12px", dur: "6.8s", delay: "0.5s", color: "#06b6d4" },
    { top: "75%", left: "88%", size: 8, tx: "-10px", ty: "-12px", dur: "9s", delay: "2s", color: "#01738D" },
    { top: "42%", left: "6%", size: 7, tx: "6px", ty: "-8px", dur: "7.5s", delay: "1.8s", color: "#f59e0b" },
    { top: "50%", left: "92%", size: 9, tx: "-8px", ty: "10px", dur: "8s", delay: "0.8s", color: "#3b82f6" },
    { top: "85%", left: "40%", size: 7, tx: "12px", ty: "-10px", dur: "7.2s", delay: "1.5s", color: "#10b981" },
    { top: "12%", left: "50%", size: 7, tx: "-10px", ty: "8px", dur: "6.5s", delay: "2.2s", color: "#F4BE38" },
  ];
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      {dots.map((d, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            top: d.top,
            left: d.left,
            width: d.size,
            height: d.size,
            borderRadius: "50%",
            background: d.color,
            boxShadow: `0 0 14px ${d.color}`,
            opacity: 0.45,
            animation: `floatOrb_${i} ${d.dur} ${d.delay} ease-in-out infinite alternate`,
          }}
        />
      ))}
      <style>{`
        ${dots.map((d, i) => `
          @keyframes floatOrb_${i} {
            0% { transform: translate(0, 0) scale(0.9); }
            100% { transform: translate(${d.tx}, ${d.ty}) scale(1.15); }
          }
        `).join("")}
      `}</style>
    </div>
  );
}

/* ─── Starfield background (matches ResultPage) ─── */
const StarField = () => (
  <style>{`
    @keyframes pulseRing {
      0%{transform:scale(1);opacity:0.8}
      100%{transform:scale(1.6);opacity:0}
    }
    @keyframes slideUp {
      from{transform:translateY(16px);opacity:0}
      to{transform:translateY(0);opacity:1}
    }
    @keyframes floatEmoji {
      0% { transform: translateY(0) scale(0.7); opacity: 1; }
      50% { transform: translateY(-35px) scale(1.25) rotate(5deg); opacity: 0.95; }
      100% { transform: translateY(-75px) scale(1.4) rotate(-5deg); opacity: 0; }
    }
    @keyframes avatarBounce {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-3px) scale(1.02); }
    }
    @keyframes avatarUrgent {
      0%, 100% { transform: rotate(0deg); }
      25% { transform: rotate(-6deg); }
      75% { transform: rotate(6deg); }
    }
    @keyframes cardPop {
      0% { transform: scale(0.97); }
      60% { transform: scale(1.02); }
      100% { transform: scale(1.0); }
    }
    @media (max-width: 540px) {
      .ans-page-inner { padding: 14px 12px 28px !important; }
      .ans-dock { padding: 12px 14px !important; gap: 10px !important; }
      .ans-dock-stats {
        width: 100% !important;
        flex-direction: row !important;
        align-items: center !important;
        justify-content: space-between !important;
        padding-top: 8px !important;
        border-top: 1px solid rgba(1, 148, 180, 0.14) !important;
      }
      .ans-q-card { padding: 20px 16px !important; }
      .ans-emoji-pad { padding: 10px 12px !important; }
    }
  `}</style>
);

/* ─── Shared page wrapper ─── */
const PageWrap = ({ children, style }) => {
  const { sessionCode } = useParams();
  const { theme: playerBgTheme } = usePlayerBackgroundTheme(null, sessionCode);
  const overlayStyle = getThemeOverlayStyle(playerBgTheme);

  return (
    <div
      data-testid="answer-page-root"
      data-theme-id={playerBgTheme.id}
      style={{
        minHeight: "100vh",
        ...getThemeBackgroundStyle(playerBgTheme, "lobby"),
        position: "relative",
        fontFamily: "'DM Sans', 'Inter', -apple-system, sans-serif",
        color: playerBgTheme.headingColor,
        overflowX: "hidden",
        ...style,
      }}
    >
      {overlayStyle && <div aria-hidden="true" style={overlayStyle} />}
      <FloatingOrbs />
      <StarField />
      <div className="ans-page-inner" style={{ position: "relative", zIndex: 1, padding: "18px 16px 36px", maxWidth: 660, margin: "0 auto" }}>
        {children}
      </div>
    </div>
  );
};

/* ─── Glass card ─── */
const GlassCard = ({ children, style }) => (
  <div
    style={{
      background: "rgba(255, 255, 255, 0.94)",
      backdropFilter: "blur(12px)",
      border: "2px solid #c7d2fe",
      borderRadius: 22,
      boxShadow: "0 10px 32px rgba(99, 102, 241, 0.08)",
      ...style,
    }}
  >
    {children}
  </div>
);

export default function AnswerPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const preloadedQuestion = location.state?.preloadedQuestion || null;
  const preloadedExpiresIn = location.state?.preloadedExpiresIn || null;
  const initialGameStart = location.state?.gameStart || null;
  const { theme: playerBgTheme } = usePlayerBackgroundTheme(null, sessionCode);
  const { mood: playerAvatarMood } = usePlayerAvatarMood();
  const [currentQuestion, setCurrentQuestion] = useState(preloadedQuestion);
  const [shuffledChoices, setShuffledChoices] = useState([]);
  const [choiceMapping, setChoiceMapping] = useState({});
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [timeLeft, setTimeLeft] = useState(
    preloadedQuestion
      ? Number(preloadedExpiresIn) || Number(preloadedQuestion.timer_seconds) || 20
      : 0
  );
  const [phase, setPhase] = useState(
    preloadedQuestion ? "question" : initialGameStart ? "starting" : "waiting"
  );
  const [gameStartInfo, setGameStartInfo] = useState(initialGameStart);
  const [counts, setCounts] = useState({});
  const [participants, setParticipants] = useState([]);
  const [ws, setWs] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [startTime, setStartTime] = useState(preloadedQuestion ? Date.now() : null);
  const [wsConnected, setWsConnected] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessMessage, setAccessMessage] = useState("");
  const [sessionInfo, setSessionInfo] = useState(null);
  const [quizStarted, setQuizStarted] = useState(Boolean(preloadedQuestion || initialGameStart));
  const [hasStartedRound, setHasStartedRound] = useState(Boolean(preloadedQuestion));
  const [floatingEmojis, setFloatingEmojis] = useState([]);
  const [lastReaction, setLastReaction] = useState(null);
  const [lockedBonus, setLockedBonus] = useState(0);
  const [lockedResponseTime, setLockedResponseTime] = useState(null);
  const [questionEpoch, setQuestionEpoch] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const timerRef = useRef(null);
  const timedLeaderboardRefreshRef = useRef(null);
  const phaseRef = useRef(
    preloadedQuestion ? "question" : initialGameStart ? "starting" : "waiting"
  );
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const countdownRetryRef = useRef(null);

  const setPhaseSafe = (nextPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  };

  const clearTimedLeaderboard = () => {
    if (timedLeaderboardRefreshRef.current) {
      clearTimeout(timedLeaderboardRefreshRef.current);
      timedLeaderboardRefreshRef.current = null;
    }
  };
  const getStoredPlayerName = () => {
    try {
      const scopedKey = `playerName_${String(sessionCode || "").trim()}`;
      return (
        sessionStorage.getItem(scopedKey) ||
        localStorage.getItem(scopedKey) ||
        sessionStorage.getItem("playerName") ||
        localStorage.getItem("playerName") ||
        ""
      ).trim();
    } catch {
      return "";
    }
  };

  const getParticipantShuffleIdentity = () => {
    try {
      const normalizedSessionCode = String(sessionCode || "").trim();
      const shuffleIdentityKey = `shuffle_identity_${normalizedSessionCode}`;
      let shuffleIdentity = localStorage.getItem(shuffleIdentityKey);

      if (!shuffleIdentity) {
        shuffleIdentity =
          (window.crypto?.randomUUID && window.crypto.randomUUID()) ||
          `${Date.now()}_${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(shuffleIdentityKey, shuffleIdentity);
      }

      return [
        getStoredPlayerName().toLowerCase(),
        localStorage.getItem(`joined_token_${normalizedSessionCode}`) || "",
        sessionStorage.getItem(`selectedAvatar_${normalizedSessionCode}`) ||
          sessionStorage.getItem("selectedAvatar") ||
          "",
        shuffleIdentity,
      ].join("::");
    } catch {
      return `${getStoredPlayerName().toLowerCase()}::${playerName || "anonymous"}`;
    }
  };

  const playerName = getStoredPlayerName();
  const profile = useProfile();
  const [profileRerenderTick, setProfileRerenderTick] = useState(0);
  const [currentUsername, setCurrentUsername] = useState("");

// fetchLeaderboardData removed as participant doesn't see leaderboard

  const hashString = (value) => {
    let hash = 2166136261;
    String(value).split("").forEach((char) => {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    });
    return hash >>> 0;
  };

  const getQuestionShuffleKey = (question) => {
    if (!question) return "";
    const choiceFingerprint = (question.choices || [])
      .map((choice, index) => [
        index,
        choice.id ?? "",
        choice.text ?? "",
        choice.image ?? "",
        choice.is_correct ? "1" : "0",
      ].join(":"))
      .join("|");

    return [
      question.id ?? "",
      question.text ?? "",
      question.image ?? "",
      question.timer_seconds ?? question.time_limit ?? "",
      choiceFingerprint,
    ].join("::");
  };

  const shuffleChoices = (choices = [], question) => {
    const choicesWithIndex = choices.map((choice, index) => ({ ...choice, originalIndex: index }));
    const seedInput = [
      "participant-choice-order",
      String(sessionCode || "").trim(),
      getParticipantShuffleIdentity(),
      getQuestionShuffleKey(question),
    ].join("::");
    let random = hashString(seedInput) || 1;
    const seededRandom = () => {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      return random / 4294967296;
    };
    const shuffled = [...choicesWithIndex];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(seededRandom() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    if (shuffled.length > 2 && shuffled.every((choice, index) => choice.originalIndex === index)) {
      const offset = 1 + (hashString(`${seedInput}::offset`) % (shuffled.length - 1));
      shuffled.push(...shuffled.splice(0, offset));
    }

    const mapping = {};
    shuffled.forEach((choice, shuffledIndex) => {
      mapping[shuffledIndex] = choice.id;
    });
    return { shuffled, mapping };
  };

  useEffect(() => {
    const checkAccess = async () => {
      const normalizedCode = String(sessionCode || "").trim().toUpperCase();
      const sessionId = String(sessionStorage.getItem("sessionId") || "").trim().toUpperCase();
      const storedPlayerName = (
        sessionStorage.getItem(`playerName_${normalizedCode}`) ||
        sessionStorage.getItem("playerName") ||
        localStorage.getItem(`playerName_${normalizedCode}`) ||
        localStorage.getItem("playerName") ||
        ""
      ).trim();
      const joinedToken =
        localStorage.getItem(`joined_token_${normalizedCode}`) ||
        localStorage.getItem(`joined_token_${sessionCode}`);
      if (!sessionId || !storedPlayerName) {
        setAccessDenied(true);
        setAccessMessage("Missing session information. Please join the session first.");
        return;
      }
      if (sessionId !== normalizedCode) {
        setAccessDenied(true);
        setAccessMessage("Session mismatch. Please join the correct session.");
        return;
      }
      if (!joinedToken) {
        setAccessDenied(true);
        setAccessMessage("You haven't joined this session. Please join first.");
        return;
      }
      if (sessionStorage.getItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`)) {
        setAccessDenied(true);
        setAccessMessage("__SESSION_ENDED__");
        return;
      }
      try {
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`));
        const sessionData = response.data;
        setSessionInfo(sessionData);
        if (sessionData.ended || sessionData.status === "ended") {
          setAccessDenied(true);
          setAccessMessage("__SESSION_ENDED__");
          return;
        }
        if (sessionData.started) {
          const hasToken = localStorage.getItem(`joined_token_${sessionCode}`);
          const isParticipant =
            sessionData.participants &&
            sessionData.participants.some((p) => p.username?.trim().toLowerCase() === playerName?.trim().toLowerCase());
          if (!isParticipant && !hasToken) {
            setAccessDenied(true);
            setAccessMessage("The quiz session is in progress. Please enter your name to join.");
            return;
          }
        }
      } catch (error) {
        console.error("Error checking session status:", error);
        setAccessDenied(true);
        setAccessMessage("Unable to verify session status. Please try again.");
        return;
      }
    };
    checkAccess();
  }, [sessionCode]);

  useEffect(() => {
    if (accessDenied) return;
    const token = localStorage.getItem("authToken");
    let closedByCleanup = false;
    isConnectingRef.current = false;

    const connectWebSocket = () => {
      if (closedByCleanup || isConnectingRef.current || wsRef.current?.readyState === WebSocket.OPEN) return;
      const wsAddress = wsUrl(`ws/quiz/${sessionCode}/`);
      const websocket = new WebSocket(wsAddress);
      isConnectingRef.current = true;

      websocket.onopen = () => {
        if (closedByCleanup) {
          try { websocket.close(1000, "Leaving page"); } catch {}
          return;
        }
        isConnectingRef.current = false;
        reconnectAttemptsRef.current = 0;
        setWsConnected(true);
        const selectedAvatar = parseInt(
          sessionStorage.getItem(`selectedAvatar_${sessionCode}`) ||
          sessionStorage.getItem("selectedAvatar") || "0"
        );
        websocket.send(JSON.stringify({ action: "join", username: playerName, avatar_id: selectedAvatar }));
        websocket.send(JSON.stringify({ action: "get_state", username: playerName }));
      };

      websocket.onmessage = (event) => {
        if (closedByCleanup) return;
        let data = null;
        try {
          if (event && typeof event.data === "string" && event.data.trim() !== "") {
            data = JSON.parse(event.data);
          } else if (event && typeof event.data === "object" && event.data !== null) {
            data = event.data;
          }
        } catch (e) {
          return;
        }
        if (!data || typeof data !== "object") return;

        const refreshStandings = () => {
          clearTimedLeaderboard();
          fetchLeaderboard();
          timedLeaderboardRefreshRef.current = setTimeout(() => {
            fetchLeaderboard();
          }, 400);
        };

        const applyLiveQuestion = (questionObj, remainingSec, { isAnswered = false } = {}) => {
          clearTimedLeaderboard();
          setCurrentQuestion(questionObj);
          setQuizStarted(true);
          setHasStartedRound(true);
          const { shuffled, mapping } = shuffleChoices(questionObj.choices, questionObj);
          setShuffledChoices(shuffled);
          setChoiceMapping(mapping);
          setTimeLeft(Math.max(0, Number(remainingSec) || 0));
          setQuestionEpoch((prev) => prev + 1);
          setSelectedChoice(null);
          setAnswered(Boolean(isAnswered));
          setStartTime(Date.now());
          setCounts({});
          setLockedBonus(0);
          setLockedResponseTime(null);
          setLastReaction(null);
          setPhaseSafe("question");
        };

        const applyGameStartState = (payload) => {
          if (!payload) return;
          setGameStartInfo((prev) => {
            if (
              prev?.started_at_ms &&
              payload.started_at_ms &&
              prev.started_at_ms === payload.started_at_ms
            ) {
              return prev;
            }
            return payload;
          });
          setQuizStarted(true);
          if (phaseRef.current === "waiting" || phaseRef.current === "starting") {
            setPhaseSafe("starting");
          }
        };

        if (data.type === "game_start") {
          applyGameStartState(data);
        } else if (data.type === "question" && data.question) {
          const durationSec = Number(data.expires_in) || Number(data.question?.timer_seconds) || Number(data.question?.time_limit) || 20;
          applyLiveQuestion(data.question, durationSec);
        } else if (data.type === "sync_state" || data.type === "current_state") {
          const serverStatus = data.status || data.state || "";
          if (serverStatus === "ended") {
            sessionStorage.setItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`, "true");
            if (wsRef.current) { try { wsRef.current.close(1000, "final"); } catch {} }
            navigate(`/result/${sessionCode}`);
            return;
          }
          if (serverStatus === "starting") {
            applyGameStartState(data);
          } else if (serverStatus === "question" && data.question) {
            const remaining = Number(data.expires_in) || Number(data.timer_remaining) || Number(data.question?.timer_seconds) || 20;
            applyLiveQuestion(data.question, remaining, { isAnswered: Boolean(data.answered) });
          } else if (serverStatus === "answer_reveal" || serverStatus === "closed") {
            if (data.question) {
              setCurrentQuestion(data.question);
              const { shuffled, mapping } = shuffleChoices(data.question.choices, data.question);
              setShuffledChoices(shuffled);
              setChoiceMapping(mapping);
            }
            setQuizStarted(true);
            setHasStartedRound(true);
            setTimeLeft(0);
            if (data.counts) setCounts(data.counts);
            if (data.answered) setAnswered(true);
            setPhaseSafe(serverStatus === "answer_reveal" ? "reveal" : "closed");
            refreshStandings();
          } else if (serverStatus === "leaderboard") {
            setQuizStarted(true);
            setHasStartedRound(true);
            setTimeLeft(0);
            setPhaseSafe("leaderboard");
            refreshStandings();
          } else if (data.session_active || serverStatus === "active") {
            setQuizStarted(true);
          }
          fetchLeaderboard();
        } else if (data.type === "quiz_started") {
          setQuizStarted(true);
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: "get_state", username: playerName }));
          }
        } else if (data.type === "participant_join" || data.type === "participant_joined" || data.type === "lobby_update" || data.type === "participant_count" || data.type === "score_update") {
          fetchLeaderboard();
        } else if (data.type === "question_closed") {
          setTimeLeft(0);
          setHasStartedRound(true);
          if (data.counts) setCounts(data.counts);
          setPhaseSafe("closed");
          refreshStandings();
        } else if (data.type === "correct_revealed") {
          setTimeLeft(0);
          setHasStartedRound(true);
          if (data.question) setCurrentQuestion(data.question);
          if (data.counts) setCounts(data.counts);
          setPhaseSafe("reveal");
          refreshStandings();
        } else if (data.type === "graph_update") {
          setCounts(data.counts);
        } else if (data.type === "next_question") {
          setTimeLeft(0);
          setQuizStarted(true);
          setHasStartedRound(true);
          setPhaseSafe("waiting");
          setCurrentQuestion(null);
          setSelectedChoice(null);
          setAnswered(false);
          setLockedBonus(0);
          setLockedResponseTime(null);
          setLastReaction(null);
          refreshStandings();
        } else if (data.type === "leaderboard_shown") {
          setTimeLeft(0);
          setQuizStarted(true);
          setHasStartedRound(true);
          setPhaseSafe("leaderboard");
          refreshStandings();
        } else if (
          data.type === "quiz_ended" ||
          data.type === "session_ended" ||
          data.type === "session_finished" ||
          data.type === "end_session" ||
          data.type === "end_quiz" ||
          data.action === "end_session" ||
          data.action === "end_quiz" ||
          (data.type === "host_update" && (data.status === "session_ended" || data.status === "quiz_ended" || data.status === "ended"))
        ) {
          sessionStorage.setItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`, "true");
          if (wsRef.current) { try { wsRef.current.close(1000, "final"); } catch {} }
          navigate(`/result/${sessionCode}`);
        } else if (data.type === "question_image_update") {
          setCurrentQuestion((prev) =>
            prev && (!data.question_id || prev.id === data.question_id)
              ? { ...prev, image: data.image }
              : prev
          );
        } else if (data.type === "join_denied") {
          setAccessDenied(true);
          setAccessMessage(data.message || "Access denied. Please join through the proper flow.");
          if (wsRef.current) wsRef.current.close();
        }
      };

      websocket.onerror = () => setWsConnected(false);

      websocket.onclose = (event) => {
        setWsConnected(false);
        isConnectingRef.current = false;
        if (!closedByCleanup && event.code !== 1000) {
          reconnectAttemptsRef.current += 1;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current - 1), 10000);
          reconnectTimerRef.current = setTimeout(connectWebSocket, delay);
        } else {
          reconnectAttemptsRef.current = 0;
        }
      };

      wsRef.current = websocket;
      setWs(websocket);
    };

    const getAuthHeaders = () => (token ? { Authorization: `Token ${token}` } : {});

    const checkSessionStatus = async () => {
      try {
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`), {
          headers: getAuthHeaders(),
        });
        const session = response.data;
        if (session?.ended || session?.status === "ended" || session?.state === "ended") {
          sessionStorage.setItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`, "true");
          if (wsRef.current) { try { wsRef.current.close(1000, "final"); } catch {} }
          navigate(`/result/${sessionCode}`);
        } else if (session?.state === "starting" && session?.game_start) {
          setGameStartInfo((prev) =>
            prev?.started_at_ms === session.game_start.started_at_ms ? prev : session.game_start
          );
          setQuizStarted(true);
          if (phaseRef.current === "waiting" || phaseRef.current === "starting") {
            setPhaseSafe("starting");
          }
        } else if (session?.started) {
          setQuizStarted(true);
          if (phaseRef.current === "starting" && session?.state && session.state !== "starting") {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              try {
                wsRef.current.send(JSON.stringify({ action: "get_state", username: playerName }));
              } catch {}
            } else {
              setPhaseSafe("waiting");
            }
          }
        }
      } catch (error) {
        console.error("Failed to check session status:", error);
      }
    };

    connectWebSocket();
    checkSessionStatus();
    const statusPollInterval = setInterval(() => {
      if (phaseRef.current === "waiting") {
        checkSessionStatus();
      }
    }, 1000);

    let bc = null;
    const normCode = String(sessionCode || "").trim().toUpperCase();
    try {
      bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || "")}`);
      bc.onmessage = (ev) => {
        try {
          const data = ev?.data;
          if (!data) return;
          if (data.type === "game_start") {
            setGameStartInfo((prev) =>
              prev?.started_at_ms && data.started_at_ms && prev.started_at_ms === data.started_at_ms
                ? prev
                : data
            );
            setQuizStarted(true);
            if (phaseRef.current === "waiting" || phaseRef.current === "starting") {
              setPhaseSafe("starting");
            }
            return;
          }
          if (data.type === "quiz_started" || data.action === "start_quiz") {
            setQuizStarted(true);
            return;
          }
          if (
            data.type === "session_ended" ||
            data.type === "quiz_ended" ||
            data.type === "end_session" ||
            data.type === "end_quiz" ||
            data.action === "end_session" ||
            data.action === "end_quiz" ||
            data.status === "ended"
          ) {
            sessionStorage.setItem(`session_ended_${normCode}`, "true");
            if (wsRef.current) { try { wsRef.current.close(1000, "final"); } catch {} }
            navigate(`/result/${sessionCode}`);
          }
        } catch {}
      };
    } catch {}

    const onStorage = (e) => {
      try {
        if (
          (e.key === "session_ended_code" && String(e.newValue || "").trim().toUpperCase() === normCode) ||
          (e.key === `session_ended_${normCode}` && e.newValue === "true") ||
          (e.key === `active_ended_${sessionCode}` && e.newValue === "true")
        ) {
          sessionStorage.setItem(`session_ended_${normCode}`, "true");
          if (wsRef.current) { try { wsRef.current.close(1000, "final"); } catch {} }
          navigate(`/result/${sessionCode}`);
        }
      } catch {}
    };
    window.addEventListener("storage", onStorage);

    return () => {
      closedByCleanup = true;
      isConnectingRef.current = false;
      clearInterval(statusPollInterval);
      if (bc) try { bc.close(); } catch {}
      window.removeEventListener("storage", onStorage);
      clearTimedLeaderboard();
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (countdownRetryRef.current) {
        clearTimeout(countdownRetryRef.current);
        countdownRetryRef.current = null;
      }
      const activeWs = wsRef.current;
      if (activeWs) {
        if (activeWs.readyState === WebSocket.CONNECTING) {
          activeWs.onopen = () => {
            try { activeWs.close(1000, "Leaving page"); } catch {}
          };
          activeWs.onclose = null;
        } else {
          try { activeWs.close(1000, "Leaving page"); } catch {}
        }
        wsRef.current = null;
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [sessionCode, playerName, navigate, accessDenied]);

  // Removed fetchLeaderboardData effect

  const getCurrentUsername = () => {
    try {
      const key = `playerName_${String(sessionCode || "").trim()}`;
      return (
        localStorage.getItem(key) ||
        sessionStorage.getItem(key) ||
        localStorage.getItem("playerName") ||
        sessionStorage.getItem("playerName") || ""
      ).trim();
    } catch { return ""; }
  };

const getUserProfileData = (username, avatarId = 0, avatarUrl = null) => {
  // Always prefer server-side avatar_url first (gallery uploads)
  if (avatarUrl && typeof avatarUrl === "string") {
    return { type: "image", src: avatarUrl };
  }
  const current = getCurrentUsername();
  const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
  const session = String(sessionCode || "").trim();
  if (String(username) === String(current)) {
    if (profile?.profileImage) return { type: "image", src: profile.profileImage };
    const storageKeys = [`profileImage_${session}_${current}`, `profileImage_${session}`, "profileImage"];
    for (const key of storageKeys) {
      try {
        const dataUrl = sessionStorage.getItem(key) || localStorage.getItem(key);
        if (dataUrl) return { type: "image", src: dataUrl };
      } catch {}
    }
    const finalAvatarId = profile?.selectedAvatar ?? avatarId ?? 0;
    return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(finalAvatarId || 0) % AVATARS.length]}?v=${v}` };
  }
  return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${v}` };
};

  useEffect(() => {
    if (preloadedQuestion && !shuffledChoices.length && preloadedQuestion.choices?.length) {
      const { shuffled, mapping } = shuffleChoices(preloadedQuestion.choices, preloadedQuestion);
      setShuffledChoices(shuffled);
      setChoiceMapping(mapping);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setCurrentUsername(getCurrentUsername()); }, [sessionCode]);

  useEffect(() => {
    const handleProfileUpdated = () => setProfileRerenderTick((v) => v + 1);
    window.addEventListener("profile:updated", handleProfileUpdated);
    return () => window.removeEventListener("profile:updated", handleProfileUpdated);
  }, []);

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (phase !== "question") return;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, currentQuestion?.id, questionEpoch]);

  // Fetch Leaderboard participants
  const fetchLeaderboard = useCallback(async () => {
    if (!sessionCode) return;
    try {
      const res = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
      if (res.data && Array.isArray(res.data)) {
        const sorted = res.data.slice().sort(
          (a, b) => (b.score || 0) - (a.score || 0) || (a.total_response_time || 0) - (b.total_response_time || 0)
        );
        setLeaderboard(sorted);
      }
    } catch (e) {
      // ignore
    }
  }, [sessionCode]);

  useEffect(() => {
    fetchLeaderboard();
    // Throttle polling: WebSocket provides real-time score updates, gentle fallback sync
    const interval = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        return; // WebSocket delivers instant live score updates
      }
      fetchLeaderboard();
    }, 8000);
    return () => clearInterval(interval);
  }, [fetchLeaderboard]);

  const handleSendReaction = (emojiChar) => {
    const id = Date.now() + Math.random();
    setFloatingEmojis((prev) => [...prev, { id, emoji: emojiChar, x: (Math.random() - 0.5) * 60 }]);
    setLastReaction(emojiChar);
    setTimeout(() => {
      setFloatingEmojis((prev) => prev.filter((item) => item.id !== id));
    }, 1500);

    const activeWs = wsRef.current;
    if (activeWs && activeWs.readyState === WebSocket.OPEN) {
      activeWs.send(JSON.stringify({
        action: "emoji_reaction",
        username: (playerName || "").trim() || "Player",
        emoji: emojiChar,
      }));
    }
  };

  const handleAnswer = (shuffledIndex) => {
    if (answered || phaseRef.current !== "question") return;
    const originalChoiceId = choiceMapping[shuffledIndex];
    if (!originalChoiceId) return;
    const responseTime = Math.max(0, Date.now() - (startTime || Date.now()));
    setSelectedChoice(originalChoiceId);
    setLockedResponseTime(Number((responseTime / 1000).toFixed(1)));
    setAnswered(true);
    const activeWs = wsRef.current;
    if (activeWs && activeWs.readyState === WebSocket.OPEN) {
      activeWs.send(JSON.stringify({
        action: "answer",
        username: playerName,
        question_id: currentQuestion.id,
        selected_choice_id: originalChoiceId,
        response_time_ms: responseTime,
      }));
    }
  };

  const handleAnswerClick = (idx) => handleAnswer(idx);
  const handleAnswerTouch = (idx, e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    handleAnswer(idx);
  };

  const getCorrectChoice = () => {
    if (!currentQuestion) return null;
    return currentQuestion.choices.find((c) => c.is_correct);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  /* ─── Executive Choice Card Themes ─── */
  const PLAYFUL_CHOICE_THEMES = [
    {
      label: "A",
      glyph: "▲",
      badgeBg: "linear-gradient(135deg, #ef4444 0%, #DC2626 100%)",
      border: "#fca5a5",
      borderSelected: "#ef4444",
      bgHover: "#fef2f2",
      bgSelected: "#fee2e2",
      glow: "rgba(239, 68, 68, 0.35)",
      checkBg: "#ef4444"
    },
    {
      label: "B",
      glyph: "◆",
      badgeBg: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
      border: "#bfdbfe",
      borderSelected: "#3b82f6",
      bgHover: "#eff6ff",
      bgSelected: "#dbeafe",
      glow: "rgba(59, 130, 246, 0.35)",
      checkBg: "#2563eb"
    },
    {
      label: "C",
      glyph: "●",
      badgeBg: "linear-gradient(135deg, #facc15 0%, #eab308 100%)",
      border: "#0194B4",
      borderSelected: "#ca8a04",
      bgHover: "#fefce8",
      bgSelected: "#fef9c3",
      glow: "rgba(250, 204, 21, 0.40)",
      checkBg: "#ca8a04"
    },
    {
      label: "D",
      glyph: "■",
      badgeBg: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
      border: "#a7f3d0",
      borderSelected: "#10b981",
      bgHover: "#ecfdf5",
      bgSelected: "#d1fae5",
      glow: "rgba(16, 185, 129, 0.35)",
      checkBg: "#059669"
    }
  ];

  /* ─── Avatar bubble ─── */
const AvatarBubble = ({ username, avatarId = 0, avatarUrl = null, size = 40 }) => {
  // Use server avatar_url first, fall back to local profile, then preset avatar
  let src;
  if (avatarUrl && typeof avatarUrl === "string") {
    src = avatarUrl;
  } else {
    const pd = getUserProfileData(username, avatarId);
    src = pd.src;
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      border: "2px solid rgba(255,255,255,0.3)",
      background: "rgba(255,255,255,0.1)", flexShrink: 0,
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <LiveAvatar
        key={profileRerenderTick}
        src={src}
        alt="avatar"
        size={size}
        variant="minimal"
        showBadge={false}
        interactive={false}
        seed={username}
      />
    </div>
  );
};
    
  /* ─── Playful Gaming Top Bar Helper (Audience Style, no outer container) ─── */
  const renderEmojiPad = () => (
    <div className="ans-emoji-pad" style={{
      marginTop: 16,
      padding: "10px 18px",
      background: "#ffffff",
      border: "1px solid rgba(15, 23, 42, 0.08)",
      borderRadius: 18,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: "0 2px 10px rgba(15, 23, 42, 0.03)",
      position: "relative",
    }}>
      <div style={{ position: "absolute", top: -10, left: "50%", transform: "translateX(-50%)", pointerEvents: "none", zIndex: 30 }}>
        {floatingEmojis.map((item) => (
          <span
            key={item.id}
            style={{
              position: "absolute",
              fontSize: 26,
              left: item.x,
              bottom: 0,
              animation: "floatEmoji 1.5s ease-out forwards",
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.2))",
            }}
          >
            {item.emoji}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        {["🔥", "👏", "💡", "🚀", "🤯", "🎯"].map((emoji) => (
          <button
            key={emoji}
            onClick={() => handleSendReaction(emoji)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              fontSize: 19,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "transform 0.15s, background 0.15s",
              outline: "none",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "scale(1.2)";
              e.currentTarget.style.background = "#F7FAFC";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
              e.currentTarget.style.background = "#f8fafc";
            }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );

  const renderTopBar = () => (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "4px 4px",
      background: "transparent",
      marginBottom: 14,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{
          width: 8, height: 8, borderRadius: "50%",
          background: wsConnected ? "#10b981" : "#f59e0b",
          boxShadow: wsConnected ? "0 0 8px #10b981" : "none"
        }} />
        <div style={{
          background: "linear-gradient(135deg, #E6F7FA 0%, #F4BE38 100%)",
          border: "2px solid #0194B4",
          borderRadius: 10,
          padding: "4px 12px",
          boxShadow: "0 2px 8px rgba(1, 148, 180, 0.20)"
        }}>
          <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 13, fontWeight: 900, color: "#172B3A", letterSpacing: 1.5 }}>
            #{sessionCode}
          </span>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 13.5, fontWeight: 800, color: playerBgTheme.headingColor, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {playerName || "Participant"}
        </span>
        <div style={{
          padding: 2,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #F4BE38 0%, #facc15 100%)",
          boxShadow: "0 2px 8px rgba(250, 204, 21, 0.5)"
        }}>
          <AvatarBubble username={playerName} avatarId={sessionStorage.getItem("selectedAvatar") || 0} size={32} />
        </div>
      </div>
    </div>
  );

  /* ══════════════════════════════════════════════════
      ACCESS DENIED
  ══════════════════════════════════════════════════ */
  if (accessDenied) {
    if (accessMessage === "__SESSION_ENDED__") {
      return (
        <PageWrap>
          <div style={{ minHeight:"calc(100vh - 40px)", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <GlassCard style={{ padding: 40, textAlign: "center", maxWidth: 420, width: "100%" }}>
              <div style={{
                width: 64, height: 64, borderRadius: "50%",
                background: "rgba(99,102,241,0.15)",
                border: "1.5px solid rgba(99,102,241,0.4)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 20px",
              }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
              </div>
              <h2 style={{ color: "#172B3A", margin: "0 0 8px", fontSize: 22, fontWeight: 700 }}>Session Concluded</h2>
              <p style={{ color: "#475569", margin: "0 0 24px", fontSize: 14, lineHeight: 1.6 }}>This presentation session has already ended.</p>
              <button onClick={() => navigate("/")} style={{ width: "100%", padding: "14px 20px", borderRadius: 12, border: "none", background: "#172B3A", color: "#ffffff", fontWeight: 700, fontSize: 14, cursor: "pointer", boxShadow: "0 4px 16px rgba(234, 88, 12, 0.35)" }}>Return to Home</button>
            </GlassCard>
          </div>
        </PageWrap>
      );
    }
    return (
      <PageWrap>
        <div style={{ minHeight: "calc(100vh - 40px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <GlassCard style={{ padding: 40, textAlign: "center", maxWidth: 420, width: "100%" }}>
            <div style={{
              width: 64, height: 64, borderRadius: "50%",
              background: "rgba(244,63,94,0.15)", border: "1.5px solid rgba(244,63,94,0.4)",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 20px",
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#F4BE38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <h2 style={{ color: "#172B3A", margin: "0 0 8px", fontSize: 22, fontWeight: 700 }}>Access Restricted</h2>
            <p style={{ color: "#475569", margin: "0 0 24px", fontSize: 14, lineHeight: 1.6 }}>{accessMessage}</p>
            <button
              onClick={() => navigate("/")}
              style={{
                width: "100%", padding: "14px 20px", borderRadius: 12, border: "none",
                background: "#172B3A",
                color: "#ffffff", fontWeight: 700, fontSize: 14, cursor: "pointer",
                boxShadow: "0 4px 12px rgba(15, 23, 42, 0.15)",
              }}
            >
              Return to Home
            </button>
          </GlassCard>
        </div>
      </PageWrap>
    );
  }

  /* ══════════════════════════════════════════════════
      STARTING COUNTDOWN PHASE
  ══════════════════════════════════════════════════ */
  if (phase === "starting" && gameStartInfo) {
    const countdownAvatarData = getUserProfileData(
      playerName,
      sessionStorage.getItem(`selectedAvatar_${String(sessionCode || "").trim().toUpperCase()}`) ||
        sessionStorage.getItem("selectedAvatar") ||
        0
    );
    const pollForFirstQuestion = (attempt = 0) => {
      if (countdownRetryRef.current) {
        clearTimeout(countdownRetryRef.current);
        countdownRetryRef.current = null;
      }
      if (phaseRef.current !== "starting") return;
      axios
        .get(apiUrl(`api/session/${sessionCode}/`))
        .then((r) => {
          if (phaseRef.current !== "starting") return;
          if (r.data?.ended || r.data?.status === "ended" || r.data?.state === "ended") {
            sessionStorage.setItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`, "true");
            navigate(`/result/${sessionCode}`);
            return;
          }
          if (r.data?.state && r.data.state !== "starting" && r.data?.started) {
            setQuizStarted(true);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              try {
                wsRef.current.send(JSON.stringify({ action: "get_state", username: playerName }));
              } catch {}
            } else {
              setPhaseSafe("waiting");
            }
            return;
          }
          if (r.data?.state === "starting" && attempt < 12) {
            countdownRetryRef.current = setTimeout(() => {
              pollForFirstQuestion(attempt + 1);
            }, 250);
          }
        })
        .catch(() => {});
    };
    return (
      <GameStartCountdown
        gameStart={gameStartInfo}
        playerName={playerName}
        playerAvatarSrc={countdownAvatarData?.src}
        theme={playerBgTheme}
        onComplete={() => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: "get_state", username: playerName }));
          }
          pollForFirstQuestion(0);
        }}
      />
    );
  }

  /* ══════════════════════════════════════════════════
      WAITING / STANDBY BEFORE FIRST QUESTION
  ══════════════════════════════════════════════════ */
  if (phase === "waiting" && !hasStartedRound) {
    const playerAvatarData = getUserProfileData(playerName, sessionStorage.getItem("selectedAvatar") || 0);
    const playerAvatarSrc = playerAvatarData?.src || `${process.env.PUBLIC_URL}/Avatars/Professional.png`;

    return (
      <PageWrap>
        {renderTopBar()}
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "12px 4px 40px" }}>
          {/* Player Ready Banner */}
          <div style={{
            background: "rgba(255, 255, 255, 0.96)",
            border: "1.5px solid #CFE6EE",
            borderRadius: 20,
            padding: "16px 20px",
            marginBottom: 18,
            boxShadow: "0 8px 24px rgba(1, 148, 180, 0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{
                width: 50, height: 50, borderRadius: "50%",
                border: "2.5px solid #0194B4",
                background: "#ffffff", flexShrink: 0,
              }}>
                <LiveAvatar
                  src={playerAvatarSrc}
                  alt={playerName || "Player"}
                  size={50}
                  mood={playerAvatarMood}
                  seed={playerName || "player"}
                />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 17, fontWeight: 800, color: "#172B3A" }}>
                    {playerName || "Participant"}
                  </span>
                  <span style={{
                    fontSize: 10, fontFamily: "'DM Mono', monospace", fontWeight: 800,
                    background: "#172B3A", color: "#ffffff",
                    padding: "2px 7px", borderRadius: 99,
                  }}>
                    YOU
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2, fontWeight: 600 }}>
                  {wsConnected ? "Connected & Ready" : "Connecting to session..."}
                </div>
              </div>
            </div>

            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: wsConnected ? "#ECFDF5" : "#FFFBEB",
              border: `1.5px solid ${wsConnected ? "#A7F3D0" : "#FDE68A"}`,
              borderRadius: 99, padding: "5px 12px",
              fontSize: 11.5, fontFamily: "'DM Mono', monospace", fontWeight: 800,
              color: wsConnected ? "#059669" : "#B45309",
            }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: wsConnected ? "#10b981" : "#f59e0b" }} />
              <span>{wsConnected ? "LIVE READY" : "SYNCING"}</span>
            </div>
          </div>

          {/* Waiting for Host / First Question Screen (No Leaderboard) */}
          <div style={{
            background: "rgba(255, 255, 255, 0.96)",
            border: "1.5px solid #0194B4",
            borderRadius: 24,
            padding: "28px 24px",
            textAlign: "center",
            boxShadow: "0 12px 32px rgba(1, 148, 180, 0.10)",
          }}>
            <VideoLoader
              title={quizStarted ? "Quiz Started · Waiting for Host Request..." : "Waiting for Host to Start..."}
              subtitle="Question 1 will appear automatically once the presenter broadcasts it."
              fullScreen={false}
              size={112}
            />
          </div>
        </div>
      </PageWrap>
    );
  }

  /* ══════════════════════════════════════════════════
      QUESTION PHASE
  ══════════════════════════════════════════════════ */
  if (phase === "question" && currentQuestion) {
    const urgent = timeLeft <= 5 && timeLeft > 0;
    const maxTimer = Number(currentQuestion?.timer_seconds || currentQuestion?.time_limit || 20);
    const speedRatio = Math.max(0, Math.min(1, timeLeft / maxTimer));
    const liveSpeedBonus = Math.max(10, Math.round(speedRatio * 500));

    // Player Persona Avatar and Mood Bubble
    const playerAvatarData = getUserProfileData(playerName, sessionStorage.getItem("selectedAvatar") || 0);
    const playerAvatarSrc = playerAvatarData?.src || `${process.env.PUBLIC_URL}/Avatars/Professional.png`;

    const myIndex = leaderboard.findIndex((p) => String(p.username).toLowerCase() === String(playerName).toLowerCase());
    const myRank = myIndex >= 0 ? myIndex + 1 : 1;
    const myScore = myIndex >= 0 ? Number(leaderboard[myIndex].score || 0) : 0;

    const getPersonaMessage = () => {
      if (lastReaction) {
        return `${playerName || "You"} reacted!`;
      }
      if (answered) {
        const choiceIdx = shuffledChoices.findIndex((c) => c.id === selectedChoice);
        const symbol = choiceIdx >= 0 ? PLAYFUL_CHOICE_THEMES[choiceIdx % PLAYFUL_CHOICE_THEMES.length].glyph : "✓";
        const timeSec =
          lockedResponseTime !== null
            ? lockedResponseTime.toFixed(1)
            : ((Date.now() - (startTime || Date.now())) / 1000).toFixed(1);
        return `Option ${symbol} locked in! Response: ${timeSec}s`;
      }
      if (urgent) {
        return `Final seconds, ${playerName || "player"}! Lock in your choice!`;
      }
      if (timeLeft <= 10) {
        return `Clock is rolling... trust your gut!`;
      }
      return `${playerName || "Player"}, analyze the options and take your shot!`;
    };

    return (
      <PageWrap>
        {renderTopBar()}
        <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap", justifyContent: "center" }}>
          {/* Main Question Column */}
          <div style={{ flex: "1 1 100%", maxWidth: 660, width: "100%", minWidth: 0 }}>

          {/* 🌟 Playful Player Persona Companion Dock */}
          <div className="ans-dock" style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            background: "rgba(255, 255, 255, 0.94)",
            backdropFilter: "blur(12px)",
            border: answered ? "2px solid #10b981" : urgent ? "2px solid #F4BE38" : "2px solid #c7d2fe",
            borderRadius: 22,
            padding: "14px 20px",
            marginBottom: 16,
            boxShadow: "0 8px 24px rgba(99, 102, 241, 0.08)",
            position: "relative",
            overflow: "hidden",
            transition: "all 0.3s ease"
          }}>
            {/* Left: Persona Avatar & Mood */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: "1 1 200px" }}>
              <div style={{
                position: "relative",
                width: 48,
                height: 48,
                borderRadius: "50%",
                border: answered ? "2.5px solid #10b981" : urgent ? "2.5px solid #F4BE38" : "2.5px solid #172B3A",
                boxShadow: answered ? "0 0 14px rgba(16,185,129,0.35)" : urgent ? "0 0 14px rgba(244,63,94,0.35)" : "0 3px 10px rgba(234,88,12,0.18)",
                background: "#ffffff",
                flexShrink: 0,
                animation: urgent && !answered ? "avatarUrgent 0.6s infinite" : "avatarBounce 3s ease-in-out infinite"
              }}>
                <LiveAvatar
                  src={playerAvatarSrc}
                  alt={playerName}
                  size={48}
                  mood={answered ? "cheer" : playerAvatarMood}
                  badgePosition="top-left"
                  seed={playerName || "player"}
                />
                {/* Persona Mood Emoji Badge */}
                <span style={{
                  position: "absolute", bottom: -1, right: -1, fontSize: 13,
                  filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
                  zIndex: 7,
                }}>
                  {answered ? <Target size={18} color="#0194B4" /> : urgent ? <Zap size={18} color="#F4BE38" /> : <Clock size={18} color="#0194B4" />}
                </span>
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ color: "#172B3A", fontWeight: 800, fontSize: 14.5 }}>
                    {playerName || "Participant"}
                  </span>
                  <span style={{
                    fontSize: 9.5, fontFamily: "'DM Mono', monospace", fontWeight: 800,
                    background: answered ? "#ecfdf5" : urgent ? "#fff1f2" : "#F7FAFC",
                    color: answered ? "#059669" : urgent ? "#DC2626" : "#172B3A",
                    border: `1px solid ${answered ? "#a7f3d0" : urgent ? "#fecdd3" : "#0194B4"}`,
                    borderRadius: 99, padding: "1px 7px", letterSpacing: 0.5
                  }}>
                    {answered ? "LOCKED IN" : urgent ? "HURRY!" : "PLAYING"}
                  </span>
                </div>

                {/* Persona Thought Bubble */}
                <div style={{
                  color: answered ? "#065f46" : urgent ? "#DC2626" : "#64748b",
                  fontSize: 12, fontWeight: 600, marginTop: 2,
                  display: "flex", alignItems: "center", gap: 5
                }}>
                  <span>{getPersonaMessage()}</span>
                </div>
              </div>
            </div>

            {/* Right: Rank Badge & Speed Bonus */}
            <div className="ans-dock-stats" style={{ textAlign: "right", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
              {/* Live Rank Pill */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  background: "#F4BE38",
                  border: "1.5px solid #0194B4",
                  borderRadius: 99,
                  padding: "3px 10px",
                  fontSize: 11,
                  fontFamily: "'DM Mono', monospace",
                  fontWeight: 800,
                  color: "#172B3A",
                  boxShadow: "0 2px 8px rgba(234, 88, 12, 0.10)",
                }}
              >
                <Trophy size={14} color="#172B3A" />
                <span>Rank #{myRank || 1}</span>
                <span style={{ color: "#172B3A", opacity: 0.75, fontWeight: 700 }}>· {myScore} pts</span>
              </div>

              {/* Speed Bonus */}
              <div style={{
                fontSize: 13, fontFamily: "'DM Mono', monospace", fontWeight: 800,
                color: answered ? "#059669" : "#ca8a04",
                display: "flex", alignItems: "center", gap: 3
              }}>
                <Zap size={14} color="#F4BE38" />
                <span>+{answered ? lockedBonus : liveSpeedBonus} pts</span>
              </div>
            </div>
          </div>

          {/* Precision Timer Bar */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: urgent ? "#DC2626" : "#059669", boxShadow: `0 0 8px ${urgent ? "rgba(225,29,72,0.5)" : "rgba(5,150,105,0.4)"}` }} />
                <span style={{ color: urgent ? "#EF4444" : playerBgTheme.subtextColor, fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}>
                  Question {currentQuestion?.order > 0 ? currentQuestion.order : 1} · {urgent ? "TIME CRITICAL" : "LIVE QUESTION"}
                </span>
              </div>
              <span style={{
                color: urgent ? "#EF4444" : playerBgTheme.headingColor,
                fontWeight: 800, fontSize: 17,
                fontFamily: "'DM Mono', monospace",
              }}>
                {timeLeft}s
              </span>
            </div>
            {/* Progress bar */}
            <div style={{ height: 5, background: playerBgTheme.isDark ? "rgba(255,255,255,0.20)" : "rgba(15,23,42,0.08)", borderRadius: 99, overflow: "hidden" }}>
              <div style={{
                height: "100%",
                background: urgent ? "#EF4444" : playerBgTheme.accentColor,
                borderRadius: 99,
                transition: "width 1s linear, background 0.5s ease",
                width: `${(timeLeft / maxTimer) * 100}%`,
              }} />
            </div>
          </div>

          {/* Question Card */}
          <div
            className="ans-q-card"
            style={{
              background: "#ffffff",
              border: "1px solid rgba(15, 23, 42, 0.08)",
              borderRadius: 20,
              padding: "26px 24px",
              marginBottom: 16,
              textAlign: "center",
              boxShadow: "0 4px 20px -2px rgba(15, 23, 42, 0.04)",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <p style={{
              color: "#172B3A", fontWeight: 800,
              fontSize: "clamp(18px, 4.4vw, 22px)",
              textAlign: "center", margin: 0, lineHeight: 1.45,
              letterSpacing: "-0.015em",
            }}>
              {currentQuestion.text}
            </p>

            {!isDefaultQuestionImage(currentQuestion.image) && (
              <div
                data-testid="player-question-image-wrapper"
                style={{
                  marginTop: 14,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <img
                  data-testid="player-question-image"
                  src={resolveQuestionImageSrc(currentQuestion.image)}
                  alt="Question"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    if (e.currentTarget.parentElement) {
                      e.currentTarget.parentElement.style.display = "none";
                    }
                  }}
                  style={{
                    display: "block",
                    margin: "0 auto",
                    maxWidth: "100%",
                    maxHeight: 200,
                    borderRadius: 10,
                    border: "1px solid rgba(1, 148, 180, 0.18)",
                    boxShadow: "0 6px 18px rgba(15, 23, 42, 0.10)",
                    objectFit: "contain",
                  }}
                />
              </div>
            )}
          </div>

          {/* Playful Gamified Choice Cards */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
            gap: 12,
            marginBottom: 16,
          }}>
            {shuffledChoices.map((choice, idx) => {
              const theme = PLAYFUL_CHOICE_THEMES[idx % PLAYFUL_CHOICE_THEMES.length];
              const isSelected = selectedChoice === choice.id;

              return (
                <button
                  key={choice.id}
                  onClick={() => {
                    if (!answered) {
                      setLockedBonus(liveSpeedBonus);
                      handleAnswerClick(idx);
                    }
                  }}
                  onTouchStart={(e) => {
                    if (!answered) {
                      setLockedBonus(liveSpeedBonus);
                      handleAnswerTouch(idx, e);
                    }
                  }}
                  disabled={answered}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "16px 18px",
                    borderRadius: 18,
                    border: isSelected
                      ? `2.5px solid ${theme.borderSelected}`
                      : `1.5px solid ${theme.border}`,
                    background: isSelected ? theme.bgSelected : "#ffffff",
                    cursor: answered ? "default" : "pointer",
                    opacity: answered && !isSelected ? 0.42 : 1,
                    transition: "all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)",
                    textAlign: "left",
                    width: "100%",
                    boxShadow: isSelected
                      ? `0 10px 26px -4px ${theme.glow}`
                      : "0 2px 8px rgba(15, 23, 42, 0.03)",
                    transform: isSelected ? "scale(1.02)" : "scale(1)",
                    outline: "none",
                    position: "relative",
                  }}
                  onMouseEnter={(e) => {
                    if (!answered) {
                      e.currentTarget.style.transform = "scale(1.015)";
                      e.currentTarget.style.background = theme.bgHover;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!answered && !isSelected) {
                      e.currentTarget.style.transform = "scale(1)";
                      e.currentTarget.style.background = "#ffffff";
                    }
                  }}
                >
                  {/* Playful Colored Symbol Badge */}
                  <div style={{
                    width: 40, height: 40, borderRadius: 12,
                    background: theme.badgeBg,
                    border: `1.5px solid ${theme.badgeBg}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#ffffff",
                    fontWeight: 800, fontSize: 20,
                    lineHeight: 1,
                    fontFamily: "'DM Mono', monospace",
                    flexShrink: 0,
                    boxShadow: `0 4px 12px ${theme.glow}`,
                  }}>
                    {theme.glyph}
                  </div>

                  <div style={{ flex: 1 }}>
                    {choice.image && (
                      <img
                        src={choice.image}
                        alt={`Choice ${idx + 1}`}
                        style={{ width: "100%", maxHeight: 90, objectFit: "cover", borderRadius: 8, marginBottom: 8 }}
                      />
                    )}
                    <span style={{ color: "#172B3A", fontWeight: 700, fontSize: "clamp(15px, 3.8vw, 17px)", lineHeight: 1.35, display: "block" }}>
                      {choice.text}
                    </span>
                  </div>

                  {/* Locked Checkmark Pill */}
                  {isSelected && (
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "4px 8px",
                      borderRadius: 99,
                      background: theme.checkBg,
                      color: "#ffffff",
                      fontSize: 10,
                      fontWeight: 800,
                      fontFamily: "'DM Mono', monospace",
                      boxShadow: `0 2px 8px ${theme.glow}`
                    }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span>LOCKED</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {renderEmojiPad()}

          </div>
        </div>
      </PageWrap>
    );
  }

  /* ══════════════════════════════════════════════════
      FALLBACK / BETWEEN QUESTIONS / REVEAL STAGE
  ══════════════════════════════════════════════════ */
  const myIndexFallback = leaderboard.findIndex(
    (p) => String(p.username || "").toLowerCase().trim() === String(playerName || "").toLowerCase().trim()
  );
  const myRankFallback = myIndexFallback >= 0 ? myIndexFallback + 1 : 1;
  const myScoreFallback = myIndexFallback >= 0 ? Number(leaderboard[myIndexFallback].score || 0) : 0;
  const rankedPlayers = leaderboard.length > 0
    ? leaderboard
    : [{ username: playerName || "Player", score: myScoreFallback, avatar_id: Number(sessionStorage.getItem("selectedAvatar") || 0) }];

  const myPlayerEntry =
    myIndexFallback >= 0
      ? { ...rankedPlayers[myIndexFallback], rank: myRankFallback }
      : {
          username: playerName || "Player",
          score: myScoreFallback,
          avatar_id: Number(sessionStorage.getItem("selectedAvatar") || 0),
          rank: myRankFallback,
        };

  const otherTopFive = rankedPlayers
    .map((p, idx) => ({ ...p, rank: idx + 1 }))
    .filter((_, idx) => (myIndexFallback >= 0 ? idx !== myIndexFallback : true))
    .slice(0, 5);

  const formatPlaceLabel = (rank) => {
    const mod100 = rank % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${rank}th Place`;
    const mod10 = rank % 10;
    if (mod10 === 1) return `${rank}st Place`;
    if (mod10 === 2) return `${rank}nd Place`;
    if (mod10 === 3) return `${rank}rd Place`;
    return `${rank}th Place`;
  };

  const getPlaceTheme = (rank) => {
    if (rank === 1) {
      return {
        cardBg: "linear-gradient(135deg, #FEF9E7 0%, #E6F7FA 100%)",
        rowBg: "linear-gradient(90deg, #FEF9E7 0%, #E6F7FA 100%)",
        border: "#F4BE38",
        badgeBg: "#FEF3C7",
        badgeColor: "#92400E",
        ring: "#F4BE38",
        pillBg: "#0194B4",
      };
    }
    if (rank === 2) {
      return {
        cardBg: "linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)",
        rowBg: "#F8FAFC",
        border: "#94A3B8",
        badgeBg: "#E2E8F0",
        badgeColor: "#334155",
        ring: "#94A3B8",
        pillBg: "#102A3A",
      };
    }
    if (rank === 3) {
      return {
        cardBg: "linear-gradient(180deg, #FFFFFF 0%, #FFF7ED 100%)",
        rowBg: "#FFF7ED",
        border: "#FDBA74",
        badgeBg: "#FFEDD5",
        badgeColor: "#C2410C",
        ring: "#D97706",
        pillBg: "#102A3A",
      };
    }
    return {
      cardBg: "linear-gradient(180deg, #FFFFFF 0%, #F2FBFC 100%)",
      rowBg: "#F8FAFC",
      border: "#0194B4",
      badgeBg: "#E6F7FA",
      badgeColor: "#01738D",
      ring: "#0194B4",
      pillBg: "#0194B4",
    };
  };

  const myTheme = getPlaceTheme(myPlayerEntry.rank);
  const myPlayerAvatar = getUserProfileData(
    myPlayerEntry.username,
    myPlayerEntry.avatar_id || 0,
    myPlayerEntry.avatar_url || null
  );

  return (
    <PageWrap>
      {renderTopBar()}
      <div style={{ maxWidth: 640, margin: "0 auto", paddingBottom: 24 }}>
        {/* Leaderboard: Centered Playing Player Container + Top 5 Others List */}
        <div style={{
          background: "#ffffff",
          border: "1.5px solid #CFE6EE",
          borderRadius: 22,
          padding: "20px 20px 22px",
          boxShadow: "0 10px 28px rgba(1, 148, 180, 0.10)",
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 18,
            paddingBottom: 10,
            borderBottom: "1px solid #EEF5F8",
          }}>
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 11,
              fontFamily: "'DM Mono', monospace",
              fontWeight: 900,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              color: "#172B3A",
            }}>
              <Trophy size={14} color="#D99A12" /> Current Standings
            </span>
            <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#01738D", fontWeight: 700 }}>
              Next question soon...
            </span>
          </div>

          {/* Centered Active Player Container */}
          <div style={{
            maxWidth: 260,
            margin: otherTopFive.length > 0 ? "0 auto 18px" : "0 auto",
            background: myTheme.cardBg,
            border: `2px solid ${myTheme.border}`,
            borderRadius: 20,
            padding: "18px 16px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            boxShadow: myPlayerEntry.rank === 1
              ? "0 8px 24px rgba(244, 190, 56, 0.22)"
              : "0 6px 18px rgba(1, 148, 180, 0.12)",
          }}>
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              fontWeight: 900,
              fontFamily: "'DM Mono', monospace",
              color: myTheme.badgeColor,
              background: myTheme.badgeBg,
              border: `1px solid ${myTheme.border}`,
              borderRadius: 99,
              padding: "3px 12px",
              marginBottom: 10,
            }}>
              <Trophy size={12} color={myPlayerEntry.rank <= 3 ? myTheme.ring : "#0194B4"} />
              {formatPlaceLabel(myPlayerEntry.rank)}
            </span>

            <div style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              border: `3px solid ${myTheme.ring}`,
              overflow: "hidden",
              background: "#ffffff",
              marginBottom: 10,
              boxShadow: "0 4px 12px rgba(16, 42, 58, 0.12)",
            }}>
              <img src={myPlayerAvatar.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>

            <div style={{
              fontWeight: 900,
              fontSize: 16,
              color: "#102A3A",
              maxWidth: "100%",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              marginBottom: 8,
            }}>
              {myPlayerEntry.username} (You)
            </div>

            <div style={{
              background: myTheme.pillBg,
              color: "#ffffff",
              fontFamily: "'DM Mono', monospace",
              fontSize: 13,
              fontWeight: 800,
              padding: "4px 16px",
              borderRadius: 99,
            }}>
              {Number(myPlayerEntry.score ?? 0).toLocaleString()} pts
            </div>
          </div>

          {/* Other Top 5 Players in Highlighted List */}
          {otherTopFive.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {otherTopFive.map((p) => {
                const pTheme = getPlaceTheme(p.rank);
                const pAvatar = getUserProfileData(p.username, p.avatar_id || 0, p.avatar_url || null);
                const isTopThree = p.rank <= 3;

                return (
                  <div
                    key={p.id || p.username || p.rank}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 14px",
                      borderRadius: 14,
                      background: pTheme.rowBg,
                      border: isTopThree ? `1.5px solid ${pTheme.border}` : "1px solid #E2E8F0",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <span style={{
                        fontFamily: "'DM Mono', monospace",
                        fontSize: 11,
                        fontWeight: 900,
                        color: pTheme.badgeColor,
                        background: pTheme.badgeBg,
                        border: isTopThree ? `1px solid ${pTheme.border}` : "1px solid #E2E8F0",
                        borderRadius: 99,
                        padding: "2px 10px",
                        flexShrink: 0,
                      }}>
                        {formatPlaceLabel(p.rank)}
                      </span>
                      <div style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        border: `2px solid ${isTopThree ? pTheme.ring : "#CBD5E1"}`,
                        overflow: "hidden",
                        background: "#ffffff",
                        flexShrink: 0,
                      }}>
                        <img src={pAvatar.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                      <span style={{
                        fontSize: 13.5,
                        fontWeight: isTopThree ? 800 : 700,
                        color: "#172B3A",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}>
                        {p.username}
                      </span>
                    </div>
                    <span style={{
                      fontFamily: "'DM Mono', monospace",
                      fontSize: 13,
                      fontWeight: 800,
                      color: "#102A3A",
                      flexShrink: 0,
                    }}>
                      {Number(p.score ?? 0).toLocaleString()} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {renderEmojiPad()}
      </div>
    </PageWrap>
  );
}

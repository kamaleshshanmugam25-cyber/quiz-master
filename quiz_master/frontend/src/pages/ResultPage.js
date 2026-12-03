import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Confetti from "react-confetti";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  BrainCircuit,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Home,
  Trophy,
  Award,
  Clock,
  Target,
  Users,
  RotateCcw,
  User,
  AlertCircle,
  ChevronDown,
  ClipboardList,
  ArrowLeft,
  Palette,
} from "lucide-react";
import { apiUrl, wsUrl } from "../config";
import { AVATARS } from "../assets/Avatar";
import VideoLoader from "../components/VideoLoader";
import LiveAvatar, { usePlayerAvatarMood } from "../components/LiveAvatar";
import PlayerBackgroundModal from "../components/PlayerBackgroundModal";
import {
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  usePlayerBackgroundTheme,
} from "../backgroundThemes";

function formatOrdinal(n) {
  const num = Number(n) || 0;
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}TH`;
  switch (num % 10) {
    case 1:
      return `${num}ST`;
    case 2:
      return `${num}ND`;
    case 3:
      return `${num}RD`;
    default:
      return `${num}TH`;
  }
}

function formatTimeTaken(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num) || num <= 0 || num > 86400000) {
    return "—";
  }
  const totalSec = Math.max(0, Math.round(num / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getRankTheme(rank) {
  if (rank === 1) {
    return {
      ring: "#F4BE38",
      badgeBg: "#FFF6D6",
      badgeBorder: "#F4BE38",
      badgeColor: "#9A6700",
      medalColor: "#D99A12",
    };
  }
  if (rank === 2) {
    return {
      ring: "#94A3B8",
      badgeBg: "#F1F5F9",
      badgeBorder: "#CBD5E1",
      badgeColor: "#475569",
      medalColor: "#64748B",
    };
  }
  if (rank === 3) {
    return {
      ring: "#D99152",
      badgeBg: "#FFF0DF",
      badgeBorder: "#E5C29F",
      badgeColor: "#9A5218",
      medalColor: "#B45309",
    };
  }
  return {
    ring: "#0194B4",
    badgeBg: "#E6F7FA",
    badgeBorder: "#98E8DE",
    badgeColor: "#01738D",
    medalColor: "#0194B4",
  };
}

function useViewportSize() {
  const [size, setSize] = useState(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 1024,
    height: typeof window !== "undefined" ? window.innerHeight : 768,
  }));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      setSize({
        width: window.innerWidth || 1024,
        height: window.innerHeight || 768,
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return size;
}

export default function ResultPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { theme: playerBgTheme } = usePlayerBackgroundTheme();
  const { mood: playerAvatarMood } = usePlayerAvatarMood();

  const normalizedCode = String(sessionCode || "").trim().toUpperCase();

  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [currentUsername, setCurrentUsername] = useState("");
  const [showConfetti, setShowConfetti] = useState(true);
  const [confettiRecycle, setConfettiRecycle] = useState(true);
  const [answerReview, setAnswerReview] = useState([]);
  const [reviewFilter, setReviewFilter] = useState("all");
  const [showAllStandings, setShowAllStandings] = useState(false);
  const [showAllReview, setShowAllReview] = useState(false);
  const [mobileSection, setMobileSection] = useState("leaderboard");
  const [showBackgroundPicker, setShowBackgroundPicker] = useState(false);

  const wsRef = useRef(null);
  const { width, height } = useViewportSize();
  const effectiveWidth =
    typeof width === "number" && Number.isFinite(width) && width > 0
      ? width
      : typeof window !== "undefined"
      ? window.innerWidth
      : 1024;
  const isMobile = effectiveWidth <= 640;

  useEffect(() => {
    const key = `playerName_${normalizedCode}`;
    const name =
      sessionStorage.getItem(key) ||
      sessionStorage.getItem("playerName") ||
      localStorage.getItem("playerName");
    setCurrentUsername(
      name && name !== "Guest" ? name.trim().toLowerCase() : ""
    );
  }, [normalizedCode]);

  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem(`joined_token_${normalizedCode}`);
        const sessionEnded = sessionStorage.getItem(`session_ended_${normalizedCode}`);
        if (!token && !sessionEnded) {
          setAccessDenied(true);
          return;
        }
        const res = await axios.get(
          apiUrl(`api/session/${normalizedCode}/participants/`)
        );
        const data = Array.isArray(res.data) ? res.data : [];
        setParticipants(data);

        const username =
          sessionStorage.getItem(`playerName_${normalizedCode}`) ||
          sessionStorage.getItem("playerName") ||
          localStorage.getItem("playerName");
        if (username && username !== "Guest") {
          try {
            const reviewRes = await axios.get(
              apiUrl(`api/session/${normalizedCode}/my-answers/?username=${encodeURIComponent(username.trim())}`)
            );
            if (Array.isArray(reviewRes.data)) setAnswerReview(reviewRes.data);
          } catch (e) {
            console.error("my-answers fetch failed:", e?.response?.status, e?.response?.data ?? e?.message);
          }
        }
      } catch {
        setAccessDenied(true);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [normalizedCode]);

  useEffect(() => {
    if (!normalizedCode) return;
    const ws = new WebSocket(wsUrl(`ws/quiz/${normalizedCode}/`));
    let socketClosedByCleanup = false;
    wsRef.current = ws;
    ws.onopen = () => {
      if (socketClosedByCleanup) {
        ws.close(1000, "Leaving page");
      }
    };
    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "leaderboard")
          setParticipants(Array.isArray(data.data) ? data.data : []);
      } catch {}
    };
    return () => {
      socketClosedByCleanup = true;
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1000, "Leaving page");
      } else if (ws.readyState === WebSocket.CONNECTING) {
        ws.onopen = () => ws.close(1000, "Leaving page");
        ws.onclose = null;
      }
      if (wsRef.current === ws) wsRef.current = null;
    };
  }, [normalizedCode]);

  const sorted = Array.isArray(participants)
    ? [...participants].sort(
        (a, b) =>
          (Number(b.score) || 0) - (Number(a.score) || 0) ||
          (Number(a.total_response_time) || 0) - (Number(b.total_response_time) || 0)
      )
    : [];

  const rankedList = sorted.map((player, index) => ({
    player,
    rank: index + 1,
  }));

  const yourIndex = currentUsername
    ? rankedList.findIndex(
        ({ player }) => player?.username?.toLowerCase().trim() === currentUsername
      )
    : -1;

  const isYourEntryMatched = yourIndex >= 0;
  const spotlightEntry = isYourEntryMatched
    ? rankedList[yourIndex]
    : rankedList[0] || null;
  const balanceEntries = spotlightEntry
    ? rankedList.filter((entry) => entry.rank !== spotlightEntry.rank)
    : [];
  const reviewCorrectCount = answerReview.filter((item) => item.is_correct === true).length;
  const totalQuestionsCount =
    answerReview.length > 0
      ? answerReview.length
      : Number(spotlightEntry?.player?.total_questions || 0);
  const correctAnswersCount =
    answerReview.length > 0
      ? reviewCorrectCount
      : Number(spotlightEntry?.player?.correct_answers || 0);

  const filteredReview = answerReview.filter((item) => {
    if (reviewFilter === "correct") return item.is_correct === true;
    if (reviewFilter === "incorrect") return item.is_correct !== true;
    return true;
  });

  const isTopThree = isYourEntryMatched && spotlightEntry.rank <= 3;

  useEffect(() => {
    if (!loading && isTopThree) {
      setShowConfetti(true);
      setConfettiRecycle(true);
      const stopRecycle = setTimeout(() => setConfettiRecycle(false), 11000);
      const hideConfetti = setTimeout(() => setShowConfetti(false), 15000);
      return () => {
        clearTimeout(stopRecycle);
        clearTimeout(hideConfetti);
      };
    }
  }, [loading, isTopThree]);

  const getAvatarSrc = (participant) => {
    if (participant?.avatar_url && typeof participant.avatar_url === "string") {
      return participant.avatar_url;
    }
    const id = participant?.avatar_id != null ? Number(participant.avatar_id) : 0;
    return `${process.env.PUBLIC_URL}${AVATARS[id % AVATARS.length]}`;
  };

  const spotlightTheme = spotlightEntry ? getRankTheme(spotlightEntry.rank) : getRankTheme(1);
  const isSpotlightFirst = spotlightEntry?.rank === 1;
  const showLeaderboard =
    balanceEntries.length > 0 && (!isMobile || mobileSection === "leaderboard");
  const showQuestionReview =
    answerReview.length > 0 && (!isMobile || mobileSection === "review");
  const isSplitDesktop = !isMobile && showLeaderboard && showQuestionReview;

  // Match initial visible capacity cleanly so both desktop panels align at equal height;
  // show one-way "See More" only when remaining items exceed that equal container capacity.
  const INITIAL_STANDINGS_LIMIT = isSplitDesktop ? 6 : 4;
  const visibleBalanceEntries = showAllStandings
    ? balanceEntries
    : balanceEntries.slice(0, INITIAL_STANDINGS_LIMIT);
  const hiddenStandingsCount = Math.max(
    0,
    balanceEntries.length - INITIAL_STANDINGS_LIMIT
  );

  const INITIAL_REVIEW_LIMIT = isSplitDesktop ? 4 : 3;
  const visibleReview = showAllReview
    ? filteredReview
    : filteredReview.slice(0, INITIAL_REVIEW_LIMIT);
  const hiddenReviewCount = Math.max(0, filteredReview.length - INITIAL_REVIEW_LIMIT);

  /* ── Loading Screen ── */
  if (loading) {
    return (
      <VideoLoader
        title="Compiling Your Results..."
        subtitle="Loading personal score & answer breakdown"
      />
    );
  }

  /* ── Access Denied Screen ── */
  if (accessDenied) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          ...getThemeBackgroundStyle(playerBgTheme, "page"),
          fontFamily: "'DM Sans', sans-serif",
          padding: 20,
          position: "relative",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#ffffff",
            border: "1.5px solid #CFE6EE",
            borderRadius: 24,
            padding: "40px 32px",
            textAlign: "center",
            boxShadow: "0 16px 38px rgba(16, 42, 58, 0.08)",
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: "#FFF1F2",
              border: "1px solid #FECDD3",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 20px",
            }}
          >
            <AlertCircle size={28} color="#DC2626" strokeWidth={2.2} />
          </div>
          <h2 style={{ fontSize: 21, fontWeight: 800, color: "#102A3A", margin: "0 0 8px" }}>
            Access Restricted
          </h2>
          <p style={{ color: "#64748B", fontSize: 14, lineHeight: 1.5, margin: "0 0 24px" }}>
            You haven't participated in this session or your access has expired.
          </p>
          <button
            onClick={() => navigate("/")}
            className="qm-btn-teal"
            style={{
              width: "100%",
              minHeight: 44,
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800&family=DM+Mono:wght@400;500;700;800&display=swap"
        rel="stylesheet"
      />

      <div
        data-testid="result-page-root"
        data-theme-id={playerBgTheme.id}
        style={{
          minHeight: "100vh",
          ...getThemeBackgroundStyle(playerBgTheme, "page"),
          position: "relative",
          overflowX: "hidden",
          fontFamily: "'DM Sans', sans-serif",
          color: playerBgTheme.headingColor,
          paddingBottom: 64,
        }}
      >
        {getThemeOverlayStyle(playerBgTheme) && (
          <div aria-hidden="true" style={getThemeOverlayStyle(playerBgTheme)} />
        )}
        <style>{`
          @keyframes qmResFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
          }
          @media (max-width: 640px) {
            .qm-res-nav { padding: 14px 14px 0 !important; }
            .qm-res-main { padding: 18px 14px 0 !important; }
            .qm-res-stat-grid { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 6px !important; }
            .qm-res-spotlight-card { padding: 20px 14px 16px !important; border-radius: 20px !important; }
            .qm-res-balance-box { padding: 14px 12px !important; border-radius: 16px !important; }
            .qm-res-balance-row { padding: 10px 10px !important; gap: 10px !important; }
            .qm-res-row-meta { display: none !important; }
            .qm-res-review-box { padding: 14px 12px !important; border-radius: 16px !important; }
            .qm-res-review-card { padding: 14px 12px !important; }
            .qm-res-review-top { flex-wrap: wrap !important; gap: 8px !important; }
            .qm-res-review-answers { padding-left: 0 !important; }
          }
        `}</style>

        {!playerBgTheme.isPureImage && (
          /* Subtle Celebration Backdrop */
          <svg
            viewBox="0 0 1440 360"
            preserveAspectRatio="none"
            style={{
              position: "fixed",
              bottom: 0,
              left: 0,
              width: "100%",
              height: "36vh",
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            <path
              d="M0,120 C280,250 560,290 880,240 C1140,200 1300,150 1440,70 L1440,360 L0,360 Z"
              fill={playerBgTheme.ribbonTealMid}
              fillOpacity="0.16"
            />
            <path
              d="M0,210 C320,300 640,310 960,285 C1180,268 1330,220 1440,165 L1440,190 C1310,245 1170,295 950,310 C620,335 300,320 0,240 Z"
              fill={playerBgTheme.ribbonGold}
              fillOpacity="0.55"
            />
            <path
              d="M0,275 C380,330 740,240 1120,305 C1290,335 1380,295 1440,280 L1440,360 L0,360 Z"
              fill={playerBgTheme.ribbonTealStart}
              fillOpacity="0.14"
            />
          </svg>
        )}

        {isTopThree && showConfetti && (
          <Confetti
            width={width || 300}
            height={height || 600}
            numberOfPieces={160}
            recycle={confettiRecycle}
            colors={["#0194B4", "#F4BE38", "#01738D", "#16A34A", "#FFF3CC"]}
          />
        )}

        {/* Top Navigation Bar */}
        <div
          className="qm-res-nav"
          style={{
            position: "relative",
            zIndex: 4,
            maxWidth: 960,
            margin: "0 auto",
            padding: "20px 20px 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 9,
              background: "rgba(255, 255, 255, 0.94)",
              border: "1px solid #DCEBF0",
              borderRadius: 99,
              padding: "8px 16px",
              boxShadow: "0 4px 12px rgba(16, 42, 58, 0.06)",
            }}
          >
            <BrainCircuit size={19} color="#0194B4" strokeWidth={2.2} />
            <span style={{ fontWeight: 900, fontSize: 13.5, letterSpacing: "0.04em", color: "#102A3A" }}>
              QUIZ <span style={{ color: "#0194B4" }}>MASTER</span>
            </span>
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div
              style={{
                background: "rgba(255, 255, 255, 0.94)",
                border: "1px solid #CFE6EE",
                borderRadius: 99,
                padding: "7px 14px",
                fontSize: 12,
                fontWeight: 700,
                color: "#01738D",
                fontFamily: "'DM Mono', monospace",
              }}
            >
              PIN {normalizedCode}
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "#FFFFFF",
                border: "1px solid #BBF7D0",
                borderRadius: 99,
                padding: "7px 14px",
                fontSize: 12,
                fontWeight: 700,
                color: "#15803D",
              }}
            >
              <CheckCircle2 size={14} color="#16A34A" strokeWidth={2.3} />
              <span>Session Completed</span>
            </div>
            <button
              type="button"
              onClick={() => setShowBackgroundPicker(true)}
              data-testid="result-background-design-btn"
              title="Background Design"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                background: "rgba(255, 255, 255, 0.94)",
                border: "1px solid #0194B4",
                borderRadius: 99,
                padding: "7px 13px",
                fontSize: 12,
                fontWeight: 700,
                color: "#01738D",
                cursor: "pointer",
              }}
            >
              <Palette size={14} strokeWidth={2.2} />
              <span>Background Design</span>
            </button>
            <button
              onClick={() => navigate("/")}
              aria-label="Back to Home"
              title="Back to Home"
              className="qm-btn-teal"
              style={{
                width: 40,
                minHeight: 40,
                padding: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Home size={17} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Main Personal Result Container */}
        <div
          className="qm-res-main"
          style={{
            position: "relative",
            zIndex: 3,
            maxWidth: isSplitDesktop ? 1120 : 880,
            margin: "0 auto",
            padding: "24px 20px 0",
          }}
        >
          {/* Page Header */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.32 }}
            style={{ textAlign: "center", marginBottom: 24 }}
          >
            <h1
              style={{
                fontSize: "clamp(28px, 4.4vw, 42px)",
                fontWeight: 900,
                letterSpacing: "-0.025em",
                margin: "0 0 6px",
              }}
            >
              <span style={{ color: playerBgTheme.headingColor }}>Your Quiz </span>
              <span style={{ color: playerBgTheme.accentColor }}>Result</span>
            </h1>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: playerBgTheme.subtextColor }}>
              Your placement summary &amp; full session standings
            </p>
          </motion.div>

          {/* ── 1. Centered Player Spotlight Container ── */}
          {spotlightEntry && (
            <motion.div
              className="qm-res-spotlight-card"
              data-testid="player-spotlight-card"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: shouldReduceMotion ? 0.08 : 0.34, ease: [0.22, 1, 0.36, 1] }}
              style={{
                maxWidth: 460,
                margin: "0 auto 20px",
                background: isSpotlightFirst
                  ? "linear-gradient(160deg, #FFFFFF 0%, #FFFBEB 100%)"
                  : "rgba(255, 255, 255, 0.98)",
                border: isSpotlightFirst
                  ? "2px solid #F4BE38"
                  : "2px solid #0194B4",
                borderRadius: 24,
                padding: "24px 22px 20px",
                textAlign: "center",
                boxShadow: isSpotlightFirst
                  ? "0 16px 38px rgba(244, 190, 56, 0.22), 0 6px 18px rgba(16, 42, 58, 0.06)"
                  : "0 16px 38px rgba(1, 148, 180, 0.14), 0 6px 18px rgba(16, 42, 58, 0.05)",
              }}
            >
              {/* Rank Pill */}
              <div style={{ marginBottom: 14 }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 900,
                    fontFamily: "'DM Mono', monospace",
                    letterSpacing: 1.1,
                    textTransform: "uppercase",
                    color: isSpotlightFirst ? "#102A3A" : "#FFFFFF",
                    background: isSpotlightFirst ? "#F4BE38" : "#0194B4",
                    borderRadius: 99,
                    padding: "5px 14px",
                    boxShadow: isSpotlightFirst
                      ? "0 4px 12px rgba(244, 190, 56, 0.32)"
                      : "0 4px 12px rgba(1, 148, 180, 0.26)",
                  }}
                >
                  <Award
                    size={13}
                    color={isSpotlightFirst ? "#102A3A" : "#F4BE38"}
                    strokeWidth={2.4}
                  />
                  {formatOrdinal(spotlightEntry.rank)} PLACE
                  {isYourEntryMatched ? " · YOU" : ""}
                </span>
              </div>

              {/* Centered Avatar */}
              <div
                style={{
                  width: 82,
                  height: 82,
                  borderRadius: "50%",
                  border: `3.5px solid ${isSpotlightFirst ? "#F4BE38" : "#0194B4"}`,
                  background: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 12px",
                  boxShadow: isSpotlightFirst
                    ? "0 0 0 5px rgba(244, 190, 56, 0.18)"
                    : "0 0 0 5px rgba(152, 232, 222, 0.45)",
                }}
              >
                <LiveAvatar
                  src={spotlightEntry.player ? getAvatarSrc(spotlightEntry.player) : null}
                  alt={spotlightEntry.player?.username || "Player"}
                  size={82}
                  mood={
                    isYourEntryMatched
                      ? playerAvatarMood === "auto" && spotlightEntry.rank === 1
                        ? "cheer"
                        : playerAvatarMood
                      : spotlightEntry.rank === 1
                      ? "cheer"
                      : "smile"
                  }
                  seed={spotlightEntry.player?.username || spotlightEntry.rank}
                />
              </div>

              {/* Player Name */}
              <div
                style={{
                  fontWeight: 900,
                  fontSize: 20,
                  color: "#102A3A",
                  marginBottom: 8,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {spotlightEntry.player.username}
                {isYourEntryMatched ? (
                  <span style={{ color: "#0194B4", fontWeight: 800 }}> (You)</span>
                ) : null}
              </div>

              {/* Score Pill */}
              <div style={{ marginBottom: 16 }}>
                <span
                  style={{
                    display: "inline-block",
                    background: "#102A3A",
                    color: "#FFFFFF",
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 13.5,
                    fontWeight: 800,
                    padding: "5px 16px",
                    borderRadius: 99,
                  }}
                >
                  {Number(spotlightEntry.player.score ?? 0).toLocaleString()} pts
                </span>
              </div>

              {/* Compact Metrics */}
              <div
                className="qm-res-stat-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 8,
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    background: "#F7FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: "8px 10px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, color: "#64748B", marginBottom: 2 }}>
                    <Trophy size={11} color={spotlightTheme.medalColor} /> POSITION
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, fontFamily: "'DM Mono', monospace", color: "#102A3A" }}>
                    #{spotlightEntry.rank}
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: "#64748B" }}>
                      /{rankedList.length}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    background: "#F7FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: "8px 10px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, color: "#64748B", marginBottom: 2 }}>
                    <Target size={11} color="#0194B4" /> CORRECT
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, fontFamily: "'DM Mono', monospace", color: "#102A3A" }}>
                    {totalQuestionsCount > 0
                      ? `${correctAnswersCount}/${totalQuestionsCount}`
                      : correctAnswersCount}
                  </div>
                </div>

                <div
                  style={{
                    background: "#F7FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: "8px 10px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, color: "#64748B", marginBottom: 2 }}>
                    <Clock size={11} color="#01738D" /> TIME
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, fontFamily: "'DM Mono', monospace", color: "#102A3A" }}>
                    {formatTimeTaken(spotlightEntry.player.total_response_time)}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── 2 & 3. Desktop Split (Left: Leaderboard, Right: Question Review) / Mobile Toggle ── */}
          <div
            data-testid="desktop-split-grid"
            style={{
              display: isSplitDesktop ? "grid" : "block",
              gridTemplateColumns: isSplitDesktop ? "repeat(2, minmax(0, 1fr))" : undefined,
              gap: isSplitDesktop ? 20 : undefined,
              alignItems: "stretch",
              marginBottom: isSplitDesktop ? 24 : 0,
            }}
          >
            {/* ── 2. Balance Players List (Left on Desktop, Default on Mobile) ── */}
            <AnimatePresence mode="wait" initial={false}>
              {showLeaderboard && (
                <motion.div
                  key="res-leaderboard-panel"
                  className="qm-res-balance-box"
                  data-testid="balance-players-list"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: shouldReduceMotion ? 0.08 : 0.26, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    maxWidth: isSplitDesktop ? "100%" : 640,
                    width: "100%",
                    height: isSplitDesktop ? "100%" : undefined,
                    display: "flex",
                    flexDirection: "column",
                    boxSizing: "border-box",
                    margin: isSplitDesktop ? 0 : "0 auto 20px",
                    background: "rgba(255, 255, 255, 0.96)",
                    border: "1.5px solid #CFE6EE",
                    borderRadius: 20,
                    padding: "18px 20px",
                    boxShadow: "0 12px 30px rgba(16, 42, 58, 0.06)",
                  }}
                >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 12,
                    letterSpacing: 1.1,
                    color: "#01738D",
                    fontWeight: 800,
                    textTransform: "uppercase",
                  }}
                >
                  <Users size={15} color="#0194B4" strokeWidth={2.3} />
                  <span>Leaderboard Standings</span>
                </div>

                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#01738D",
                    background: "#E6F7FA",
                    border: "1px solid #98E8DE",
                    borderRadius: 99,
                    padding: "3px 10px",
                  }}
                >
                  {balanceEntries.length} Other {balanceEntries.length === 1 ? "Player" : "Players"}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  flex: 1,
                }}
              >
                {visibleBalanceEntries.map(({ player, rank }) => {
                  const rowTheme = getRankTheme(rank);
                  const isTopRank = rank <= 3;

                  return (
                    <div
                      key={`${rank}-${player.id || player.username}`}
                      className="qm-res-balance-row"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        background: isTopRank ? "#FAFDFF" : "#FFFFFF",
                        border: `1.5px solid ${isTopRank ? rowTheme.badgeBorder : "#E2E8F0"}`,
                        borderRadius: 14,
                        padding: "10px 14px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            minWidth: 38,
                            height: 28,
                            padding: "0 8px",
                            borderRadius: 9,
                            background: rowTheme.badgeBg,
                            border: `1px solid ${rowTheme.badgeBorder}`,
                            color: rowTheme.badgeColor,
                            fontFamily: "'DM Mono', monospace",
                            fontSize: 11.5,
                            fontWeight: 900,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          #{rank}
                        </span>

                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            border: `2px solid ${rowTheme.ring}`,
                            background: "#FFFFFF",
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {player ? (
                            <img
                              src={getAvatarSrc(player)}
                              alt={player.username}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            <User size={16} color="#0194B4" />
                          )}
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 800,
                              fontSize: 14,
                              color: "#102A3A",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {player.username}
                          </div>
                          {isTopRank && (
                            <div
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                fontFamily: "'DM Mono', monospace",
                                color: rowTheme.badgeColor,
                              }}
                            >
                              {formatOrdinal(rank)} PLACE
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                        {Number(player.total_questions || 0) > 0 && (
                          <span
                            className="qm-res-row-meta"
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              fontFamily: "'DM Mono', monospace",
                              color: "#64748B",
                            }}
                          >
                            {Number(player.correct_answers || 0)}/{Number(player.total_questions)}
                          </span>
                        )}

                        <span
                          style={{
                            background: rank === 1 ? "#0194B4" : "#102A3A",
                            color: "#FFFFFF",
                            fontFamily: "'DM Mono', monospace",
                            fontSize: 12,
                            fontWeight: 800,
                            padding: "4px 12px",
                            borderRadius: 99,
                          }}
                        >
                          {Number(player.score ?? 0).toLocaleString()} pts
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!showAllStandings && hiddenStandingsCount > 0 && (
                <div style={{ marginTop: "auto", paddingTop: 14, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => setShowAllStandings(true)}
                    className="qm-btn-teal"
                    style={{
                      minHeight: 38,
                      padding: "0 18px",
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: 12.5,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                    }}
                  >
                    <span>See {hiddenStandingsCount} More ({balanceEntries.length} Total)</span>
                    <ChevronDown size={15} strokeWidth={2.4} />
                  </button>
                </div>
              )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mobile Toggle: View Question and Answer / Back to Leaderboard */}
          {isMobile && answerReview.length > 0 && (
            <div
              style={{
                maxWidth: 640,
                margin: "0 auto 18px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              {mobileSection === "leaderboard" ? (
                <button
                  type="button"
                  onClick={() => setMobileSection("review")}
                  data-testid="mobile-view-review-btn"
                  style={{
                    width: "100%",
                    minHeight: 44,
                    padding: "0 20px",
                    borderRadius: 14,
                    border: "1.5px solid #0194B4",
                    background: "#F4BE38",
                    color: "#102A3A",
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: 14,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    cursor: "pointer",
                    boxShadow: "0 6px 18px rgba(244, 190, 56, 0.32)",
                  }}
                >
                  <ClipboardList size={17} strokeWidth={2.3} />
                  <span>View Question and Answer ({answerReview.length})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMobileSection("leaderboard")}
                  data-testid="mobile-back-leaderboard-btn"
                  style={{
                    width: "100%",
                    minHeight: 42,
                    padding: "0 18px",
                    borderRadius: 14,
                    border: "1.5px solid #0194B4",
                    background: "#FFFFFF",
                    color: "#01738D",
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: 13.5,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(16, 42, 58, 0.06)",
                  }}
                >
                  <ArrowLeft size={16} strokeWidth={2.3} />
                  <span>
                    {balanceEntries.length > 0 ? "Back to Leaderboard" : "Back to Summary"}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* ── 3. Interactive Personal Question Review (Right on Desktop) ── */}
          <AnimatePresence mode="wait" initial={false}>
            {showQuestionReview && (
              <motion.div
                key="res-question-review-panel"
                className="qm-res-review-box"
                data-testid="question-review-box"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: shouldReduceMotion ? 0.08 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  maxWidth: isSplitDesktop ? "100%" : 640,
                  width: "100%",
                  height: isSplitDesktop ? "100%" : undefined,
                  display: "flex",
                  flexDirection: "column",
                  boxSizing: "border-box",
                  margin: isSplitDesktop ? 0 : "0 auto 24px",
                  background: "rgba(255, 255, 255, 0.96)",
                  border: "1.5px solid #CFE6EE",
                  borderRadius: 20,
                  padding: "18px 20px",
                  boxShadow: "0 12px 30px rgba(16, 42, 58, 0.06)",
                }}
              >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontFamily: "'DM Mono', monospace",
                    fontSize: 12,
                    letterSpacing: 1.2,
                    color: "#01738D",
                    fontWeight: 800,
                    textTransform: "uppercase",
                  }}
                >
                  Your Question Review ({answerReview.length})
                </span>

                <div style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    { key: "all", label: `All (${answerReview.length})` },
                    { key: "correct", label: `Correct (${reviewCorrectCount})` },
                    { key: "incorrect", label: `Missed (${answerReview.length - reviewCorrectCount})` },
                  ].map((tab) => {
                    const active = reviewFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        onClick={() => {
                          setReviewFilter(tab.key);
                          setShowAllReview(false);
                        }}
                        style={{
                          padding: "6px 14px",
                          borderRadius: 10,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          background: active ? "#0194B4" : "#F8FAFC",
                          color: active ? "#FFFFFF" : "#334155",
                          border: active ? "1px solid #0194B4" : "1px solid #CBD5E1",
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  flex: 1,
                }}
              >
                {visibleReview.map((item) => {
                  const notAnswered = item.selected_choice_id === null;
                  const correct = item.is_correct === true;

                  return (
                    <div
                      key={item.question_number}
                      className="qm-res-review-card"
                      style={{
                        background: "#FFFFFF",
                        border: `1.5px solid ${correct ? "#A7F3D0" : notAnswered ? "#E2E8F0" : "#FECDD3"}`,
                        borderRadius: 14,
                        padding: "12px 15px",
                        boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
                      }}
                    >
                      <div className="qm-res-review-top" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flex: 1 }}>
                          <span
                            style={{
                              fontFamily: "'DM Mono', monospace",
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#01738D",
                              background: "#E6F7FA",
                              borderRadius: 6,
                              padding: "2px 8px",
                              flexShrink: 0,
                              marginTop: 2,
                            }}
                          >
                            Q{item.question_number}
                          </span>
                          <span style={{ fontSize: 15, fontWeight: 700, color: "#102A3A", lineHeight: 1.4 }}>
                            {item.question_text}
                          </span>
                        </div>

                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            background: correct ? "#ECFDF5" : notAnswered ? "#F8FAFC" : "#FFF1F2",
                            border: `1px solid ${correct ? "#A7F3D0" : notAnswered ? "#E2E8F0" : "#FECDD3"}`,
                            color: correct ? "#059669" : notAnswered ? "#64748B" : "#DC2626",
                            borderRadius: 99,
                            padding: "4px 12px",
                            fontSize: 11,
                            fontWeight: 700,
                            fontFamily: "'DM Mono', monospace",
                            flexShrink: 0,
                          }}
                        >
                          {correct ? (
                            <>
                              <CheckCircle2 size={13} /> Correct
                            </>
                          ) : notAnswered ? (
                            <>
                              <MinusCircle size={13} /> Unanswered
                            </>
                          ) : (
                            <>
                              <XCircle size={13} /> Incorrect
                            </>
                          )}
                        </div>
                      </div>

                      <div className="qm-res-review-answers" style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 36 }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 13 }}>
                          <span style={{ color: "#64748B", fontWeight: 600, width: 88, flexShrink: 0 }}>
                            Your Answer:
                          </span>
                          <span
                            style={{
                              fontWeight: 700,
                              color: notAnswered ? "#94A3B8" : correct ? "#059669" : "#DC2626",
                              fontStyle: notAnswered ? "italic" : "normal",
                            }}
                          >
                            {notAnswered ? "None submitted" : item.selected_choice_text}
                          </span>
                        </div>

                        {!correct && (
                          <div style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 13 }}>
                            <span style={{ color: "#64748B", fontWeight: 600, width: 88, flexShrink: 0 }}>
                              Correct:
                            </span>
                            <span style={{ fontWeight: 700, color: "#059669" }}>
                              {item.correct_choice_text}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {!showAllReview && hiddenReviewCount > 0 && (
                <div style={{ marginTop: "auto", paddingTop: 14, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => setShowAllReview(true)}
                    className="qm-btn-teal"
                    style={{
                      minHeight: 38,
                      padding: "0 18px",
                      fontFamily: "'DM Sans', sans-serif",
                      fontSize: 12.5,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                    }}
                  >
                    <span>See {hiddenReviewCount} More ({filteredReview.length} Total)</span>
                    <ChevronDown size={15} strokeWidth={2.4} />
                  </button>
                </div>
              )}
              </motion.div>
            )}
          </AnimatePresence>
          </div>

          {/* ── 4. Bottom Actions ── */}
          <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={() => navigate("/join")}
              className="qm-btn-teal"
              style={{
                minHeight: 44,
                padding: "0 26px",
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 600,
                fontSize: 15,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
              }}
            >
              <RotateCcw size={16} strokeWidth={2.3} />
              <span>Join Another Session</span>
            </button>
          </div>
        </div>
      </div>

      {showBackgroundPicker && (
        <PlayerBackgroundModal onClose={() => setShowBackgroundPicker(false)} />
      )}
    </>
  );
}

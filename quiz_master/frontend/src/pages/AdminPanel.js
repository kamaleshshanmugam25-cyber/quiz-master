import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import { apiUrl } from "../config";
import AdminSidebar from "../components/AdminSidebar";
import AdminPageHeader from "../components/AdminPageHeader";
import { AnimatedCard, AnimatedSection } from "../components/MotionContainers";
import { MOTION_EASE } from "../components/PageTransition";
import { useIsInsideAdminLayout } from "../context/AdminUIContext";
import { AVATARS } from "../assets/Avatar";

// Material UI Icons
import PeopleIcon from "@mui/icons-material/People";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import BarChartIcon from "@mui/icons-material/BarChart";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RefreshIcon from "@mui/icons-material/Refresh";
import PieChartIcon from "@mui/icons-material/PieChart";
import SpeedIcon from "@mui/icons-material/Speed";
import WavingHandIcon from "@mui/icons-material/WavingHand";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PaletteIcon from "@mui/icons-material/Palette";

function getAdminDisplayName() {
  try {
    const raw = (localStorage.getItem("adminUsername") || "").trim();
    if (!raw) return "Admin";
    const base = raw.includes("@") ? raw.split("@")[0].trim() : raw;
    const clean = base || raw;
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  } catch {
    return "Admin";
  }
}

function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function AdminPanel() {
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [totalJoined, setTotalJoined] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [activeBinHover, setActiveBinHover] = useState(null);

  // Safe Avatar Helper
  const getAvatarSrc = (avatarId, customUrl) => {
    if (customUrl && typeof customUrl === "string" && customUrl.startsWith("http")) {
      return customUrl;
    }
    const idx = Math.abs(Number(avatarId || 0)) % (AVATARS.length || 1);
    return `${process.env.PUBLIC_URL || ""}${AVATARS[idx] || "/Avatars/Professional.png"}?v=3`;
  };

  const fmt = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const submitted = useMemo(() => participants.filter((p) => p.submitted), [participants]);
  const avgScore = useMemo(() => {
    if (submitted.length === 0) return 0;
    return Math.round(submitted.reduce((a, b) => a + Number(b.score || 0), 0) / submitted.length);
  }, [submitted]);

  const maxScore = useMemo(() => {
    if (participants.length === 0) return 0;
    return Math.max(...participants.map((p) => Number(p.score || 0)), 0);
  }, [participants]);

  const successRatio = useMemo(() => {
    const total = totalJoined || participants.length;
    if (total === 0) return 0;
    return Math.round((presentCount / total) * 100);
  }, [totalJoined, participants.length, presentCount]);

  const fastestTime = useMemo(() => {
    const valid = submitted.filter((p) => Number(p.time_seconds || 0) > 0);
    if (!valid.length) return null;
    return Math.min(...valid.map((p) => Number(p.time_seconds)));
  }, [submitted]);

  // Load Quizzes List
  useEffect(() => {
    if (!token) return navigate("/admin-login");
    axios
      .get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } })
      .then((r) => {
        setQuizzes(r.data || []);
        if (r.data?.length && !selectedQuizId) setSelectedQuizId(r.data[0].id);
      })
      .catch(() => navigate("/admin-login"));
  }, [token, navigate, selectedQuizId]);

  // Load Reports / Telemetry Data
  const loadData = useCallback(async (isManual = false) => {
    if (!selectedQuizId || !token) return;
    if (isManual) setLoading(true);
    try {
      const r = await axios.get(apiUrl(`api/reports/${selectedQuizId}/`), {
        headers: { Authorization: `Token ${token}` },
      });
      const data = r.data || {};
      setParticipants(data.participants || []);
      setTotalJoined(data.total_joined || (data.participants ? data.participants.length : 0));
      setPresentCount(data.present_count || (data.participants ? data.participants.filter((p) => p.submitted).length : 0));
    } catch (err) {
      console.error("Dashboard error:", err);
    } finally {
      if (isManual) setLoading(false);
    }
  }, [selectedQuizId, token]);

  useEffect(() => {
    loadData(true);
    const t = setInterval(() => loadData(false), 5000);
    return () => clearInterval(t);
  }, [loadData]);

  // Sorted Leaderboard
  const sorted = useMemo(() => {
    return [...participants].sort(
      (a, b) => (b.score || 0) - (a.score || 0) || (a.time_seconds || 0) - (b.time_seconds || 0)
    );
  }, [participants]);

  // Visible Participants: 8 only by default, or all when showAll is true
  const displayedParticipants = useMemo(() => {
    if (showAll) {
      return sorted;
    }
    return sorted.slice(0, 8);
  }, [sorted, showAll]);

  // High-Resolution SVG Score Distribution Curve & Column Histogram
  const scoreDistribution = useMemo(() => {
    const max = Math.max(maxScore, 100);
    const bins = [
      { label: "0–20%", min: 0, max: 0.2 * max, count: 0 },
      { label: "21–40%", min: 0.2 * max, max: 0.4 * max, count: 0 },
      { label: "41–60%", min: 0.4 * max, max: 0.6 * max, count: 0 },
      { label: "61–80%", min: 0.6 * max, max: 0.8 * max, count: 0 },
      { label: "81–100%", min: 0.8 * max, max: max + 1, count: 0 },
    ];
    participants.forEach((p) => {
      const s = Number(p.score || 0);
      for (const b of bins) {
        if (s >= b.min && s <= b.max) {
          b.count++;
          break;
        }
      }
    });
    const maxCount = Math.max(...bins.map((b) => b.count), 1);
    return { bins, maxCount };
  }, [participants, maxScore]);

  // SVG Chart Dimensions & Spline Calculations
  const chartPoints = useMemo(() => {
    const { bins, maxCount } = scoreDistribution;
    const xs = [50, 150, 250, 350, 450];
    return bins.map((bin, i) => {
      const heightPercent = bin.count / maxCount;
      const y = 140 - heightPercent * 105;
      return { x: xs[i], y, count: bin.count, label: bin.label };
    });
  }, [scoreDistribution]);

  // Cubic Bezier Spline Path for the Smooth Curve
  const splinePath = useMemo(() => {
    if (chartPoints.length < 5) return "";
    const p = chartPoints;
    return `M ${p[0].x} ${p[0].y} C ${p[0].x + 50} ${p[0].y}, ${p[1].x - 50} ${p[1].y}, ${p[1].x} ${p[1].y} ` +
           `C ${p[1].x + 50} ${p[1].y}, ${p[2].x - 50} ${p[2].y}, ${p[2].x} ${p[2].y} ` +
           `C ${p[2].x + 50} ${p[2].y}, ${p[3].x - 50} ${p[3].y}, ${p[3].x} ${p[3].y} ` +
           `C ${p[3].x + 50} ${p[3].y}, ${p[4].x - 50} ${p[4].y}, ${p[4].x} ${p[4].y}`;
  }, [chartPoints]);

  const splineAreaPath = useMemo(() => {
    if (!splinePath) return "";
    return `${splinePath} L 450 145 L 50 145 Z`;
  }, [splinePath]);

  // Donut Gauge Calculations (Radius = 50, Circumference = 314.159)
  const circumference = 314.159;
  const strokeDashCompleted = (Math.min(100, successRatio) / 100) * circumference;
  const strokeDashRemainder = circumference - strokeDashCompleted;

  const adminDisplayName = useMemo(() => getAdminDisplayName(), []);
  const timeGreeting = useMemo(() => getTimeGreeting(), []);
  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    []
  );

  return (
    <Page>
      <main className="flex-1 overflow-auto p-4 md:p-6 space-y-5 bg-[#F7FAFC]/50">
        {/* ─── Top Page Intro & Actions ─── */}
        <AdminPageHeader
          icon={<BarChartIcon sx={{ fontSize: 18 }} />}
          title="Dashboard & Metrics"
          subtitle="Real-time overview of active quizzes, engagement, and standings"
        >
          {/* Quiz Set Selector */}
          <div className="flex items-center gap-1.5 bg-[#E6F7FA]/70 border border-[#0194B4]/90 rounded-xl px-2.5 py-1">
            <span className="text-[11px] text-[#172B3A] font-bold uppercase tracking-wider hidden sm:inline">Set:</span>
            <select
              value={selectedQuizId || ""}
              onChange={(e) => {
                setSelectedQuizId(Number(e.target.value));
                setShowAll(false);
              }}
              className="bg-transparent text-xs font-bold text-gray-800 focus:outline-none cursor-pointer max-w-[96px] sm:max-w-[200px]"
            >
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title}
                </option>
              ))}
            </select>
          </div>

          {/* Live Sync Pulse */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-bold text-emerald-700 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live Telemetry</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => loadData(true)}
            className="p-1.5 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#0194B4] shadow-sm transition-all"
            title="Refresh Dashboard"
          >
            <RefreshIcon sx={{ fontSize: 16 }} className={loading ? "animate-spin text-[#0194B4]" : ""} />
          </button>
        </AdminPageHeader>
        {/* ─── Welcome Back Banner ─── */}
        <AnimatedSection delay={0}>
          <section
            aria-label="Welcome banner"
            className="relative overflow-hidden rounded-2xl border border-[#CFE6EE] bg-gradient-to-r from-white via-[#F2FBFC] to-[#FFFDF4] px-4 py-3.5 md:px-5 md:py-4 shadow-sm"
          >
            <div className="absolute -top-10 -right-8 w-36 h-36 rounded-full bg-[#FFF6D9]/70 pointer-events-none" />
            <div className="absolute -bottom-12 right-24 w-28 h-28 rounded-full bg-[#E6F7FA]/80 pointer-events-none" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#0194B4] border border-[#01738D]/30 flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(1,148,180,0.38)] ring-2 ring-[#E6F7FA] shrink-0">
                  <WavingHandIcon sx={{ fontSize: 21, color: "#F4BE38" }} />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#E6F7FA] text-[#01738D] border border-[#98E8DE]">
                      <AutoAwesomeIcon sx={{ fontSize: 11, color: "#E59A13" }} />
                      {timeGreeting}
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {todayLabel}
                    </span>
                  </div>

                  <h1
                    className="font-black text-[#172B3A] tracking-tight leading-snug truncate"
                    style={{ fontSize: "clamp(1.05rem, 1.5vw, 1.35rem)" }}
                  >
                    Welcome back, <span className="text-[#0194B4]">{adminDisplayName}</span>!
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate("/admin/background-design")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CFE6EE] hover:bg-[#F4BE38] hover:border-[#F4BE38] text-[#172B3A] hover:text-black text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <PaletteIcon sx={{ fontSize: 15 }} />
                  <span>Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/admin/create-quiz")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CFE6EE] hover:bg-[#F4BE38] hover:border-[#F4BE38] text-[#172B3A] hover:text-black text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <AddIcon sx={{ fontSize: 15 }} />
                  <span>Create Quiz</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/admin/quiz-management")}
                  className="qm-btn-teal inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold shadow-sm cursor-pointer"
                >
                  <PlayArrowIcon sx={{ fontSize: 15 }} />
                  <span>Host Live</span>
                </button>
              </div>
            </div>
          </section>
        </AnimatedSection>

        {/* ─── Row 1: Executive KPI Metric Cards ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
          {/* 1. Joined */}
          <AnimatedCard index={0} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">JOINED</span>
              <div className="w-8 h-8 rounded-xl bg-[#E6F7FA] border border-[#E2E8F0] flex items-center justify-center text-[#0194B4]">
                <PeopleIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">{totalJoined}</div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-semibold text-emerald-700">In Active Session</span>
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-[#E6F7FA]/50 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* 2. Attended / Completed */}
          <AnimatedCard index={1} className="bg-white border border-emerald-100/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">ATTENDED</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <CheckCircleIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight">{presentCount}</div>
              <div className="text-[11px] font-medium text-gray-500 mt-1.5">
                {totalJoined - presentCount} awaiting answers
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-emerald-50/40 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* 3. Average Score */}
          <AnimatedCard index={2} className="bg-white border border-blue-100/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">AVG SCORE</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <TrendingUpIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {avgScore} <span className="text-xs font-bold text-gray-400">pts</span>
              </div>
              <div className="text-[11px] font-medium text-gray-500 mt-1.5">
                Class average
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-blue-50/40 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* 4. Top Score */}
          <AnimatedCard index={3} className="bg-white border border-amber-100/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">TOP SCORE</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <EmojiEventsIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-amber-700 tracking-tight">
                {maxScore} <span className="text-xs font-bold text-amber-500">pts</span>
              </div>
              <div className="text-[11px] font-semibold text-amber-800 mt-1.5 truncate">
                {sorted[0] ? `Leader: ${sorted[0].username}` : "First place mark"}
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-amber-50/50 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* 5. Success % */}
          <AnimatedCard index={4} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">SUCCESS %</span>
              <div className="w-8 h-8 rounded-xl bg-[#E6F7FA] border border-[#E2E8F0] flex items-center justify-center text-[#0194B4]">
                <BarChartIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-[#0194B4] tracking-tight">{successRatio}%</div>
              {/* Progress bar */}
              <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <motion.div
                  className="bg-[#F4BE38] h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, successRatio))}%` }}
                  transition={{ duration: 0.65, ease: MOTION_EASE }}
                />
              </div>
              <div className="text-[10px] font-medium text-gray-500 mt-1">
                Completion Rate
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-[#E6F7FA]/40 rounded-full pointer-events-none" />
          </AnimatedCard>
        </div>

        {/* ─── Row 2: Modern Interactive Dual Analytics Graphs ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Chart 1: High-End SVG Performance Curve & Column Graph (2 Cols) */}
          <AnimatedSection delay={0.14} className="lg:col-span-2 bg-white border border-[#E2E8F0]/90 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <BarChartIcon sx={{ fontSize: 18 }} className="text-[#0194B4]" />
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Score Distribution Curve & Frequency
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-[#01738D] bg-[#E6F7FA] border border-[#0194B4] px-2 py-0.5 rounded-full">
                  Avg: {avgScore} pts
                </span>
                <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  Top: {maxScore} pts
                </span>
              </div>
            </div>

            {/* SVG Visual Canvas */}
            <div className="relative w-full overflow-hidden">
              <svg viewBox="0 0 500 170" className="w-full h-44 overflow-visible">
                <defs>
                  {/* Linear gradient for area fill */}
                  <linearGradient id="curveAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#eab308" stopOpacity="0.22" />
                    <stop offset="70%" stopColor="#eab308" stopOpacity="0.04" />
                    <stop offset="100%" stopColor="#eab308" stopOpacity="0.00" />
                  </linearGradient>

                  {/* Column Bar Solid Ocean Blue */}
                  <linearGradient id="barColumnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0194B4" />
                    <stop offset="100%" stopColor="#0194B4" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid lines */}
                {[35, 70, 105, 140].map((y) => (
                  <line
                    key={y}
                    x1="25"
                    y1={y}
                    x2="475"
                    y2={y}
                    stroke="#f1f5f9"
                    strokeWidth="1.2"
                    strokeDasharray={y === 140 ? "none" : "3,3"}
                  />
                ))}

                {/* Subtle Area under the spline curve */}
                {splineAreaPath && (
                  <path d={splineAreaPath} fill="url(#curveAreaGrad)" />
                )}

                {/* Histogram Column Pillars */}
                {chartPoints.map((pt, i) => {
                  const barH = 140 - pt.y;
                  const isHovered = activeBinHover === i;

                  return (
                    <g
                      key={i}
                      onMouseEnter={() => setActiveBinHover(i)}
                      onMouseLeave={() => setActiveBinHover(null)}
                      className="cursor-pointer"
                    >
                      {/* Background pillar track */}
                      <rect
                        x={pt.x - 22}
                        y={35}
                        width={44}
                        height={105}
                        rx={8}
                        fill={isHovered ? "#fff7ed" : "#f8fafc"}
                        stroke={isHovered ? "#fed7aa" : "transparent"}
                        strokeWidth="1"
                        className="transition-colors duration-200"
                      />

                      {/* Active Pillar */}
                      <rect
                        x={pt.x - 18}
                        y={pt.y}
                        width={36}
                        height={Math.max(4, barH)}
                        rx={6}
                        fill="url(#barColumnGrad)"
                        opacity={isHovered ? 1 : 0.85}
                        className="transition-all duration-300"
                        filter={isHovered ? "drop-shadow(0 4px 10px rgba(1, 148, 180, 0.25))" : "none"}
                      />

                      {/* Count label above bar */}
                      <text
                        x={pt.x}
                        y={pt.y - 7}
                        textAnchor="middle"
                        fill="#F4BE38"
                        fontSize="11"
                        fontFamily="'DM Mono', monospace"
                        fontWeight="800"
                      >
                        {pt.count}
                      </text>

                      {/* X-axis Label below baseline */}
                      <text
                        x={pt.x}
                        y={158}
                        textAnchor="middle"
                        fill={isHovered ? "#172B3A" : "#64748b"}
                        fontSize="10"
                        fontFamily="'DM Sans', sans-serif"
                        fontWeight={isHovered ? "800" : "600"}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}

                {/* Smooth Spline Connecting Peaks */}
                {splinePath && (
                  <path
                    d={splinePath}
                    fill="none"
                    stroke="#ca8a04"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="drop-shadow-sm"
                  />
                )}

                {/* Glowing Node Points on Spline */}
                {chartPoints.map((pt, i) => (
                  <circle
                    key={`dot-${i}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={activeBinHover === i ? 6 : 4}
                    fill="#ffffff"
                    stroke="#ca8a04"
                    strokeWidth="2.5"
                    className="transition-all duration-200"
                  />
                ))}
              </svg>
            </div>

            {/* Bottom Legend / Metric Breakdown */}
            <div className="mt-2 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span className="text-[11px] font-medium">Performance brackets based on class peak score ({maxScore} pts)</span>
              <span className="text-[11px] font-semibold text-gray-700">Total Sample: {participants.length} players</span>
            </div>
          </AnimatedSection>

          {/* Chart 2: Completion & Telemetry Donut Gauge (1 Col) */}
          <AnimatedSection delay={0.2} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <PieChartIcon sx={{ fontSize: 18 }} className="text-emerald-600" />
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Attendance & Engagement
                </h3>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {successRatio}% Active
              </span>
            </div>

            {/* Donut Gauge Visual */}
            <div className="flex items-center justify-center my-4 relative">
              <svg viewBox="0 0 140 140" className="w-32 h-32 -rotate-90">
                {/* Background Ring */}
                <circle
                  cx="70"
                  cy="70"
                  r="50"
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="14"
                />
                {/* Completed Arc (Emerald) */}
                <circle
                  cx="70"
                  cy="70"
                  r="50"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="14"
                  strokeDasharray={`${strokeDashCompleted} ${strokeDashRemainder}`}
                  strokeLinecap="round"
                  className="transition-all duration-700"
                />
              </svg>

              {/* Center Donut Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-black text-gray-900 font-sans tracking-tight leading-none">
                  {successRatio}%
                </span>
                <span className="text-[9px] font-mono font-bold text-gray-400 uppercase tracking-widest mt-1">
                  SUBMITTED
                </span>
              </div>
            </div>

            {/* Metrics Breakdown Strip */}
            <div className="space-y-2 pt-2 border-t border-gray-100 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Submitted:</span>
                </div>
                <span className="font-mono font-bold text-gray-900">{presentCount}</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#F4BE38]" />
                  <span>In Session:</span>
                </div>
                <span className="font-mono font-bold text-gray-900">{totalJoined - presentCount}</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                  <SpeedIcon sx={{ fontSize: 13 }} className="text-blue-500" />
                  <span>Fastest Speed:</span>
                </div>
                <span className="font-mono font-bold text-blue-700">
                  {fastestTime !== null ? `${fastestTime}s` : "--"}
                </span>
              </div>
            </div>
          </AnimatedSection>
        </div>

        {/* ─── Row 3: Leaderboard Roster with "See All" Option ─── */}
        <AnimatedSection delay={0.24} className="bg-white border border-[#E3EAE7] rounded-2xl shadow-sm overflow-hidden">
          {/* Header Bar */}
          <div className="px-4 md:px-5 py-3 flex justify-between items-center bg-[#0194B4] border-b border-[#01738D]">
            <span className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-2">
              <EmojiEventsIcon sx={{ fontSize: 16, color: "#F4BE38" }} /> Leaderboard Roster
            </span>
            <span className="text-[10px] font-mono font-bold text-[#243332] bg-[#F4BE38] border border-[#E5AB24] px-2.5 py-0.5 rounded-full">
              {sorted.length > 8 && !showAll ? `Showing 8 of ${sorted.length} Players` : `${sorted.length} Players Total`}
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#fafafa] border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-center w-14">RANK</th>
                  <th className="px-4 py-3 text-left">PARTICIPANT</th>
                  <th className="px-4 py-3 text-left w-28">SCORE</th>
                  <th className="hidden sm:table-cell px-4 py-3 text-left w-24">TIME</th>
                  <th className="px-4 py-3 text-right w-24">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-sans">
                {displayedParticipants.map((p, idx) => {
                  const rankNumber = idx + 1;
                  const isTopOne = rankNumber === 1 && p.score > 0;
                  const isTopTwo = rankNumber === 2 && p.score > 0;
                  const isTopThree = rankNumber === 3 && p.score > 0;

                  return (
                    <tr key={p.id || p.username || idx} className="hover:bg-[#E6F7FA]/40 transition-colors group">
                      {/* Rank */}
                      <td className="px-4 py-3 text-center">
                        {isTopOne ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-white font-mono font-black text-xs shadow-sm">
                            1
                          </span>
                        ) : isTopTwo ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-300 text-slate-800 font-mono font-black text-xs shadow-sm">
                            2
                          </span>
                        ) : isTopThree ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700 text-white font-mono font-black text-xs shadow-sm">
                            3
                          </span>
                        ) : (
                          <span className="font-mono text-gray-400 font-semibold text-xs">
                            #{rankNumber}
                          </span>
                        )}
                      </td>

                      {/* Participant with Avatar */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full overflow-hidden border border-[#0194B4] bg-[#E6F7FA] flex-shrink-0 shadow-sm">
                            <img
                              src={getAvatarSrc(p.avatar_id, p.avatar_url)}
                              alt={p.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-gray-900 text-sm truncate group-hover:text-[#0194B4] transition-colors">
                              {p.username}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                              {p.session_code ? (
                                <span className="font-mono text-[#0194B4] font-semibold">PIN #{p.session_code}</span>
                              ) : (
                                <span>Verified Attendee</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Score */}
                      <td className="px-4 py-3">
                        <div className="flex items-baseline gap-1">
                          <span className="font-mono font-black text-sm text-[#0194B4]">{p.score || 0}</span>
                          <span className="text-[10px] font-bold text-gray-400 uppercase">pts</span>
                        </div>
                      </td>

                      {/* Time */}
                      <td className="hidden sm:table-cell px-4 py-3 font-mono text-gray-500">
                        {p.submitted ? fmt(p.time_seconds || 0) : "--:--"}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 text-right">
                        {p.submitted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircleIcon sx={{ fontSize: 11 }} className="text-emerald-500" />
                            Done
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F7FA] text-[#0194B4] border border-[#0194B4]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F4BE38] animate-pulse" />
                            Live
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Empty State */}
          {sorted.length === 0 && !loading && (
            <div className="py-10 text-center text-gray-400 text-xs">
              No participants joined yet. Start a session to see real-time player data.
            </div>
          )}

          {/* Footer: See All (8 Only by default) */}
          {sorted.length > 8 && (
            <div className="p-3.5 border-t border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#F7FAFC] via-white to-[#E6F7FA]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500">
                  {showAll ? (
                    <>Showing all <strong className="text-gray-900 font-bold">{sorted.length}</strong> attendees</>
                  ) : (
                    <>Showing <strong className="text-gray-900 font-bold">8</strong> of <strong className="text-gray-900 font-bold">{sorted.length}</strong> attendees</>
                  )}
                </span>
                {!showAll && (
                  <span className="text-[10.5px] font-mono font-bold text-[#01738D] bg-[#E6F7FA] px-2 py-0.5 rounded-full border border-[#0194B4]">
                    +{sorted.length - 8} more
                  </span>
                )}
              </div>

              {!showAll ? (
                <button
                  onClick={() => setShowAll(true)}
                  className="qm-btn-teal inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold cursor-pointer"
                >
                  <span>See All ({sorted.length})</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </button>
              ) : (
                <button
                  onClick={() => setShowAll(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-[#0194B4] hover:border-[#0194B4] text-[#01738D] hover:bg-[#E6F7FA]/80 rounded-xl text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  <span>Show 8 Only</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15"></polyline>
                  </svg>
                </button>
              )}
            </div>
          )}
        </AnimatedSection>
      </main>
    </Page>
  );
}

/* ─── Preserved StatCard Export for backward compatibility ─── */
export function StatCard({ icon, label, value, c }) {
  const styles = {
    blue:   { border: "border-[#E2E8F0]", bg: "bg-[#E6F7FA]", text: "text-[#01738D]" },
    green:  { border: "border-green-100",  bg: "bg-green-50",  text: "text-green-700"  },
    indigo: { border: "border-[#E2E8F0]", bg: "bg-[#E6F7FA]", text: "text-[#01738D]" },
    amber:  { border: "border-amber-100",  bg: "bg-amber-50",  text: "text-amber-700"  },
    teal:   { border: "border-teal-100",   bg: "bg-teal-50",   text: "text-teal-700"   },
  }[c] || { border: "border-[#E2E8F0]", bg: "bg-[#E6F7FA]", text: "text-[#01738D]" };

  return (
    <div className={`bg-white border ${styles.border} rounded-xl p-3 shadow-sm flex flex-col justify-between h-full`}>
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${styles.bg} ${styles.text} mb-2`}>
        {icon}
      </div>
      <div className={`text-xl font-black leading-none ${styles.text}`}>{value}</div>
      <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mt-1 leading-tight">{label}</div>
    </div>
  );
}

/* ─── Shared Page Layout (Imported across Admin screens) ─── */
export function Page({ children }) {
  const isInsideAdminLayout = useIsInsideAdminLayout();

  if (isInsideAdminLayout) {
    return (
      <div className="flex-1 flex flex-col min-w-0 max-h-screen overflow-hidden">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAFC] flex">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0 max-h-screen overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/* ─── Shared Header Layout (Imported across Admin screens) ─── */
export function Header({ logo: logoSrc, title, children }) {
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0] shadow-sm pl-16 md:pl-5 pr-3 md:pr-5 py-2.5 min-h-[60px] flex items-center justify-between gap-2 flex-shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        {logoSrc && <img src={logoSrc} alt="logo" className="h-5 md:h-6 hidden sm:block flex-shrink-0" />}
        {logoSrc && <div className="hidden sm:block w-px h-4 bg-gray-200 flex-shrink-0" />}
        <span className="text-xs font-bold text-gray-700 uppercase tracking-wide truncate">{title}</span>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
    </header>
  );
}

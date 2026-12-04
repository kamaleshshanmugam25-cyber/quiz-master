import React, { useEffect, useMemo, useState, useCallback } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { apiUrl } from "../config";
import { Page } from "./AdminPanel";
import { AnimatedCard, AnimatedSection } from "../components/MotionContainers";
import { MOTION_EASE } from "../components/PageTransition";
import AdminPageHeader from "../components/AdminPageHeader";
import { AVATARS } from "../assets/Avatar";

// Material UI Icons
import GroupIcon from "@mui/icons-material/Group";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import BarChartIcon from "@mui/icons-material/BarChart";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import PrintIcon from "@mui/icons-material/Print";
import SearchIcon from "@mui/icons-material/Search";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TimerIcon from "@mui/icons-material/Timer";
import RefreshIcon from "@mui/icons-material/Refresh";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";

export default function AdminReports() {
  const token = useMemo(() => localStorage.getItem("authToken"), []);
  const [quizzes, setQuizzes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [totalJoined, setTotalJoined] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [quizMeta, setQuizMeta] = useState({ title: "", total_questions: 0 });
  const [loading, setLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'completed' | 'live'
  const [sortBy, setSortBy] = useState("score_desc"); // 'score_desc' | 'score_asc' | 'time_asc' | 'name_asc'
  const [showAll, setShowAll] = useState(false);

  // Safe Avatar Helper
  const getAvatarSrc = (avatarId, customUrl) => {
    if (customUrl && typeof customUrl === "string" && customUrl.startsWith("http")) {
      return customUrl;
    }
    const idx = Math.abs(Number(avatarId || 0)) % (AVATARS.length || 1);
    const path = AVATARS[idx] || "/Avatars/Professional.png";
    return `${process.env.PUBLIC_URL || ""}${path}?v=3`;
  };

  // Format response time (mm:ss or seconds)
  const fmtTime = (s) => {
    const sec = Number(s || 0);
    if (sec <= 0) return "--:--";
    const m = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // Fetch Quiz Sets List
  useEffect(() => {
    if (!token) return;
    axios
      .get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } })
      .then((r) => {
        const list = r.data || [];
        setQuizzes(list);
        if (list.length && !selectedId) {
          setSelectedId(list[0].id);
        }
      })
      .catch((err) => console.error("Error fetching quiz sets:", err));
  }, [token]);

  // Load Reports Data
  const loadReports = useCallback(
    async (isManual = false) => {
      if (!selectedId || !token) return;
      if (isManual) setLoading(true);
      try {
        const r = await axios.get(apiUrl(`api/reports/${selectedId}/`), {
          headers: { Authorization: `Token ${token}` },
        });
        const data = r.data || {};
        setParticipants(data.participants || []);
        setTotalJoined(data.total_joined || (data.participants ? data.participants.length : 0));
        setPresentCount(data.present_count || (data.participants ? data.participants.filter(p => p.submitted).length : 0));
        setQuizMeta({
          title: data.quiz_title || "",
          total_questions: data.total_questions || 0,
        });
        setLastRefreshed(new Date());
      } catch (err) {
        console.error("Error loading report:", err);
      } finally {
        if (isManual) setLoading(false);
      }
    },
    [selectedId, token]
  );

  useEffect(() => {
    loadReports(true);
    const timer = setInterval(() => loadReports(false), 5000);
    return () => clearInterval(timer);
  }, [loadReports]);

  // Derived Analytics
  const submittedList = useMemo(() => participants.filter((p) => p.submitted), [participants]);
  const avgScore = useMemo(() => {
    if (!submittedList.length) return 0;
    const sum = submittedList.reduce((acc, p) => acc + Number(p.score || 0), 0);
    return Math.round(sum / submittedList.length);
  }, [submittedList]);

  const topScore = useMemo(() => {
    if (!participants.length) return 0;
    return Math.max(...participants.map((p) => Number(p.score || 0)), 0);
  }, [participants]);

  const successRatio = useMemo(() => {
    const total = totalJoined || participants.length;
    if (total === 0) return 0;
    return Math.round((presentCount / total) * 100);
  }, [totalJoined, participants.length, presentCount]);

  const fastestTime = useMemo(() => {
    const valid = submittedList.filter((p) => Number(p.time_seconds || 0) > 0);
    if (!valid.length) return null;
    return Math.min(...valid.map((p) => Number(p.time_seconds)));
  }, [submittedList]);

  // Top 3 Champions
  const topChampions = useMemo(() => {
    return [...participants]
      .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.time_seconds || 0) - (b.time_seconds || 0))
      .slice(0, 3);
  }, [participants]);

  // Score Distribution Histogram
  const scoreDistribution = useMemo(() => {
    const max = Math.max(topScore, 100);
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
  }, [participants, topScore]);

  // Filter & Sort Logic
  const filteredParticipants = useMemo(() => {
    let list = [...participants];
    if (statusFilter === "completed") {
      list = list.filter((p) => p.submitted);
    } else if (statusFilter === "live") {
      list = list.filter((p) => !p.submitted);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((p) => (p.username || "").toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      if (sortBy === "score_desc") {
        return (b.score || 0) - (a.score || 0) || (a.time_seconds || 0) - (b.time_seconds || 0);
      }
      if (sortBy === "score_asc") {
        return (a.score || 0) - (b.score || 0);
      }
      if (sortBy === "time_asc") {
        return (a.time_seconds || 0) - (b.time_seconds || 0);
      }
      if (sortBy === "name_asc") {
        return (a.username || "").localeCompare(b.username || "");
      }
      return 0;
    });

    return list;
  }, [participants, statusFilter, searchQuery, sortBy]);

  // Visible Participants: 8 only by default, or all when showAll is true
  const displayedParticipants = useMemo(() => {
    if (showAll) {
      return filteredParticipants;
    }
    return filteredParticipants.slice(0, 8);
  }, [filteredParticipants, showAll]);

  // CSV Export
  const handleExportCSV = () => {
    if (!participants.length) return;
    const selectedQuiz = quizzes.find((q) => q.id === selectedId);
    const title = (selectedQuiz?.title || "Quiz_Report").replace(/[^a-zA-Z0-9_-]/g, "_");
    const headers = ["Rank", "Username", "Score (pts)", "Response Time (s)", "Status", "Room PIN", "Joined At"];
    const rows = [...participants]
      .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.time_seconds || 0) - (b.time_seconds || 0))
      .map((p, i) => [
        i + 1,
        `"${(p.username || "").replace(/"/g, '""')}"`,
        p.score || 0,
        p.time_seconds || 0,
        p.submitted ? "Completed" : "Live In-Session",
        p.session_code || "",
        p.joined_at || "",
      ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Report_${title}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const selectedQuiz = quizzes.find((q) => q.id === selectedId);

  return (
    <Page>
      {/* Print Styles */}
      <style>{`
        @media print {
          .no-print, aside, nav, header { display: none !important; }
          .print-header { display: block !important; margin-bottom: 20px; }
          body, main { background: #ffffff !important; padding: 0 !important; color: #000000 !important; }
          .print-full-table { overflow: visible !important; }
        }
      `}</style>

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto p-4 md:p-6 space-y-5 bg-[#F7FAFC]/50">
        {/* ─── Top Page Intro & Actions ─── */}
        <AdminPageHeader
          icon={<BarChartIcon sx={{ fontSize: 18 }} />}
          title="Reports & Analytics"
          subtitle="Real-time session performance, podium rankings, and score distributions"
          className="no-print"
        >
          {/* Quiz Selector */}
          <div className="flex items-center gap-1.5 bg-[#E6F7FA]/60 border border-[#0194B4]/90 rounded-xl px-2.5 py-1">
            <span className="text-[11px] text-[#172B3A] font-bold uppercase tracking-wider hidden sm:inline">Set:</span>
            <select
              value={selectedId || ""}
              onChange={(e) => {
                setSelectedId(Number(e.target.value));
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

          {/* Export CSV Button */}
          <button
            onClick={handleExportCSV}
            disabled={!participants.length}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-[#0194B4] text-gray-700 hover:text-[#0194B4] rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-40"
            title="Download CSV Spreadsheet"
          >
            <FileDownloadIcon sx={{ fontSize: 15 }} className="text-[#0194B4]" />
            <span className="hidden md:inline">Export CSV</span>
          </button>

          {/* Print Report Button */}
          <button
            onClick={handlePrint}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:border-[#0194B4] text-gray-700 hover:text-[#0194B4] rounded-xl text-xs font-bold shadow-sm transition-all"
            title="Print Executive Performance Sheet"
          >
            <PrintIcon sx={{ fontSize: 15 }} className="text-gray-500" />
            <span className="hidden md:inline">Print</span>
          </button>

          {/* Manual Refresh / Pulse */}
          <button
            onClick={() => loadReports(true)}
            className="no-print p-1.5 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#0194B4] shadow-sm transition-all"
            title="Refresh Real-time Data"
          >
            <RefreshIcon sx={{ fontSize: 16 }} className={loading ? "animate-spin text-[#0194B4]" : ""} />
          </button>
        </AdminPageHeader>
        {/* Printable Title Block */}
        <div className="hidden print-header">
          <h1 className="text-xl font-black text-gray-900 uppercase tracking-tight">Quizmaster Performance Report</h1>
          <p className="text-xs text-gray-600">
            Quiz: {selectedQuiz?.title || "Live Session"} · Total Participants: {totalJoined} · Generated: {new Date().toLocaleString()}
          </p>
        </div>

        {/* Section 1: Executive KPI Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
          {/* Card 1: Attendees */}
          <AnimatedCard index={0} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">PARTICIPANTS</span>
              <div className="w-8 h-8 rounded-xl bg-[#E6F7FA] border border-[#E2E8F0] flex items-center justify-center text-[#0194B4]">
                <GroupIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">{totalJoined}</div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-semibold text-emerald-700">Live Attendees</span>
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-[#E6F7FA]/50 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* Card 2: Avg Score */}
          <AnimatedCard index={1} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">AVG SCORE</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <TrendingUpIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {avgScore} <span className="text-sm font-bold text-gray-400">pts</span>
              </div>
              <div className="text-[11px] font-medium text-gray-500 mt-1.5">
                {submittedList.length ? `${submittedList.length} submitted` : "Awaiting submissions"}
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-blue-50/40 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* Card 3: Top Score */}
          <AnimatedCard index={2} className="bg-white border border-amber-100/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">TOP SCORE</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <EmojiEventsIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-amber-700 tracking-tight">
                {topScore} <span className="text-sm font-bold text-amber-500">pts</span>
              </div>
              <div className="text-[11px] font-semibold text-amber-800 mt-1.5 truncate">
                {topChampions[0] ? `Leader: ${topChampions[0].username}` : "First place benchmark"}
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-amber-50/50 rounded-full pointer-events-none" />
          </AnimatedCard>

          {/* Card 4: Success / Completion */}
          <AnimatedCard index={3} className="bg-white border border-emerald-100/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-gray-400 uppercase">SUCCESS %</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <BarChartIcon sx={{ fontSize: 18 }} />
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight">{successRatio}%</div>
              {/* Mini progress bar */}
              <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <motion.div
                  className="bg-emerald-500 h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, successRatio))}%` }}
                  transition={{ duration: 0.65, ease: MOTION_EASE }}
                />
              </div>
              <div className="text-[10px] font-medium text-gray-500 mt-1">
                {presentCount} completed · {totalJoined - presentCount} in session
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-emerald-50/40 rounded-full pointer-events-none" />
          </AnimatedCard>
        </div>

        {/* Section 2: Top 3 Podium Spotlight (Active when topScore > 0) */}
        {topScore > 0 && topChampions.length > 0 && (
          <AnimatedSection delay={0.12} className="bg-gradient-to-r from-[#F7FAFC] via-white to-amber-50/80 border border-[#0194B4]/70 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3 border-b border-[#E2E8F0] pb-2">
              <div className="flex items-center gap-2">
                <MilitaryTechIcon sx={{ fontSize: 20 }} className="text-amber-500" />
                <span className="text-xs font-extrabold text-gray-800 uppercase tracking-wide">Podium Champions</span>
              </div>
              <span className="text-[11px] text-gray-500 font-medium">Real-time leaderboard rank</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {topChampions.map((champ, idx) => {
                const isFirst = idx === 0;
                const isSecond = idx === 1;
                const isThird = idx === 2;

                const borderStyle = isFirst
                  ? "border-amber-300 bg-gradient-to-b from-amber-50/60 to-white ring-2 ring-amber-300/40"
                  : isSecond
                  ? "border-slate-300 bg-gradient-to-b from-slate-50/70 to-white"
                  : "border-[#0194B4] bg-gradient-to-b from-[#F7FAFC] to-white";

                const badgeBg = isFirst ? "bg-amber-500 text-white" : isSecond ? "bg-slate-400 text-white" : "bg-amber-700 text-white";

                return (
                  <AnimatedCard
                    key={champ.username || idx}
                    index={idx}
                    baseDelay={0.14}
                    className={`rounded-xl border p-3 flex items-center gap-3 relative shadow-sm ${borderStyle}`}
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center font-mono font-black text-xs ${badgeBg}`}>
                      {idx + 1}
                    </div>

                    <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white shadow-sm flex-shrink-0 bg-[#F4BE38]">
                      <img
                        src={getAvatarSrc(champ.avatar_id, champ.avatar_url)}
                        alt={champ.username}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold text-gray-900 text-sm truncate">{champ.username}</div>
                      <div className="text-[11px] text-gray-500 flex items-center gap-2">
                        <span className="font-bold text-[#0194B4] font-mono">{champ.score} pts</span>
                        {champ.time_seconds > 0 && (
                          <span className="text-gray-400">· {fmtTime(champ.time_seconds)}</span>
                        )}
                      </div>
                    </div>

                    {isFirst && (
                      <span className="absolute top-2 right-2 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#F4BE38] text-[#172B3A] border border-[#0194B4]" title="1st Place Champion">
                        #1
                      </span>
                    )}
                  </AnimatedCard>
                );
              })}
            </div>
          </AnimatedSection>
        )}

        {/* Section 3: Attendee Leaderboard & Performance Table */}
        <AnimatedSection delay={0.16} className="bg-white border border-[#E2E8F0]/90 rounded-2xl shadow-sm overflow-hidden print-full-table">
          {/* Table Header Bar & Filter Controls */}
          <div className="p-3 md:p-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gradient-to-b from-white to-[#E6F7FA]">
            {/* Left: Title + Attendee Count Pill */}
            <div className="flex items-center gap-2.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#F4BE38] text-[#172B3A]" />
              <h2 className="text-xs md:text-sm font-extrabold text-gray-800 uppercase tracking-wide">
                PARTICIPANT LEADERBOARD
              </h2>
              <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#F4BE38] text-[#01738D] border border-[#0194B4]">
                {filteredParticipants.length > 8 && !showAll
                  ? `Showing 8 of ${filteredParticipants.length} Attendees`
                  : `${filteredParticipants.length} Attendee${filteredParticipants.length === 1 ? "" : "s"}`}
              </span>
            </div>

            {/* Middle: Status Filter Tabs */}
            <div className="no-print inline-flex p-1 bg-gray-100/80 rounded-xl self-start md:self-center border border-gray-200/60 text-xs font-bold">
              {[
                { key: "all", label: `All (${participants.length})` },
                { key: "completed", label: `Completed (${presentCount})` },
                { key: "live", label: `Live (${totalJoined - presentCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => {
                    setStatusFilter(tab.key);
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-all text-[11px] ${
                    statusFilter === tab.key
                      ? "bg-white text-[#0194B4] shadow-sm"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Right: Search Input */}
            <div className="no-print flex items-center gap-2">
              <div className="relative">
                <SearchIcon
                  sx={{ fontSize: 16 }}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  placeholder="Filter by name..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                  }}
                  className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0194B4] focus:bg-white w-44 md:w-56 font-medium text-gray-800 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Table Element */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#fafafa] border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-center w-14">RANK</th>
                  <th className="px-4 py-3 text-left">PARTICIPANT</th>
                  <th className="px-4 py-3 text-left w-36">SCORE</th>
                  <th className="hidden sm:table-cell px-4 py-3 text-left w-28">RESPONSE TIME</th>
                  <th className="px-4 py-3 text-right w-28">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-sans">
                {displayedParticipants.map((p, idx) => {
                  const rankNumber = idx + 1;
                  const isTopOne = rankNumber === 1 && p.score > 0;
                  const isTopTwo = rankNumber === 2 && p.score > 0;
                  const isTopThree = rankNumber === 3 && p.score > 0;

                  const relativeScoreRatio = topScore > 0 ? Math.round((Number(p.score || 0) / topScore) * 100) : 0;

                  return (
                    <tr
                      key={p.id || p.username || idx}
                      className="hover:bg-[#E6F7FA]/40 transition-colors group"
                    >
                      {/* Rank Column */}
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

                      {/* Participant Identity Column */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#0194B4]/80 bg-[#E6F7FA] flex-shrink-0 shadow-sm">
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
                              {p.joined_at && (
                                <span className="hidden md:inline text-gray-300">· {new Date(p.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Score Column */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-baseline gap-1">
                            <span className="font-mono font-black text-sm sm:text-base text-[#0194B4]">
                              {p.score || 0}
                            </span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase">pts</span>
                          </div>
                          {/* Relative mini score bar */}
                          <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-[#F4BE38] h-full rounded-full transition-all duration-300"
                              style={{ width: `${Math.max(2, relativeScoreRatio)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Time Column */}
                      <td className="hidden sm:table-cell px-4 py-3">
                        <div className="inline-flex items-center gap-1.5 font-mono text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                          <TimerIcon sx={{ fontSize: 13 }} className="text-gray-400" />
                          <span>{p.submitted ? fmtTime(p.time_seconds) : "--:--"}</span>
                        </div>
                      </td>

                      {/* Status Column */}
                      <td className="px-4 py-3 text-right">
                        {p.submitted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm">
                            <CheckCircleIcon sx={{ fontSize: 12 }} className="text-emerald-500" />
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-[#E6F7FA] text-[#0194B4] border border-[#0194B4]">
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
          {filteredParticipants.length === 0 && !loading && (
            <div className="py-12 px-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#E6F7FA] border border-[#0194B4] text-[#ca8a04] flex items-center justify-center mx-auto mb-3">
                <GroupIcon sx={{ fontSize: 24 }} />
              </div>
              <h3 className="text-sm font-bold text-gray-800 mb-1">No Participants Found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                {searchQuery
                  ? `No attendees matched your search query "${searchQuery}".`
                  : "Invite attendees by launching a session or sharing the session PIN."}
              </p>
            </div>
          )}

          {/* Footer: "See All" / "Show 8 Only" Button */}
          {filteredParticipants.length > 8 && (
            <div className="no-print p-3.5 border-t border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#F7FAFC] via-white to-[#E6F7FA]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500">
                  {showAll ? (
                    <>Showing all <strong className="text-gray-900 font-bold">{filteredParticipants.length}</strong> attendees</>
                  ) : (
                    <>Showing <strong className="text-gray-900 font-bold">8</strong> of <strong className="text-gray-900 font-bold">{filteredParticipants.length}</strong> attendees</>
                  )}
                </span>
                {!showAll && (
                  <span className="text-[10.5px] font-mono font-bold text-[#01738D] bg-[#F4BE38]/80 px-2 py-0.5 rounded-full border border-[#0194B4]">
                    +{filteredParticipants.length - 8} more
                  </span>
                )}
              </div>

              {!showAll ? (
                <button
                  onClick={() => setShowAll(true)}
                  className="qm-btn-teal inline-flex items-center gap-2 px-4 min-h-[40px] text-xs font-semibold cursor-pointer"
                >
                  <span>See All ({filteredParticipants.length})</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </button>
              ) : (
                <button
                  onClick={() => setShowAll(false)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#0194B4] hover:border-[#0194B4] text-[#01738D] hover:bg-[#E6F7FA]/80 rounded-xl text-xs font-bold shadow-sm transition-all active:scale-95"
                >
                  <span>Show 8 Only</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="18 15 12 9 6 15"></polyline>
                  </svg>
                </button>
              )}
            </div>
          )}
        </AnimatedSection>

        {/* Section 4: Score Distribution Histogram & Performance Audit */}
        <AnimatedSection delay={0.22} className="bg-white border border-[#E2E8F0]/90 rounded-2xl p-4 md:p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <BarChartIcon sx={{ fontSize: 18 }} className="text-[#0194B4]" />
              <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                Cohort Score Distribution
              </h3>
            </div>
            <span className="text-[11px] text-gray-400 font-medium">Frequency distribution</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            {/* Histogram Pillars */}
            <div className="md:col-span-2">
              <div className="flex items-end gap-2 sm:gap-4 h-32 pt-4 px-2">
                {scoreDistribution.bins.map((bin, i) => {
                  const heightPercent = Math.max(8, Math.round((bin.count / scoreDistribution.maxCount) * 100));
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5 min-w-0 group cursor-pointer">
                      <span className="text-[10px] font-mono font-bold text-[#0194B4] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-transform">
                        {bin.count}
                      </span>
                      <div className="w-full bg-[#E6F7FA] rounded-t-lg h-24 flex items-end overflow-hidden p-0.5">
                        <motion.div
                          className="w-full bg-[#0194B4] rounded-t-md group-hover:bg-[#01738D]"
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPercent}%` }}
                          transition={{ duration: 0.55, delay: 0.24 + i * 0.04, ease: MOTION_EASE }}
                        />
                      </div>
                      <span className="text-[9.5px] font-mono font-semibold text-gray-500 tracking-tight text-center truncate w-full">
                        {bin.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Session Health Audit Callouts */}
            <div className="bg-[#fffbf7] border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5 text-xs">
              <div className="text-[11px] font-bold text-[#172B3A] uppercase tracking-wide border-b border-[#E2E8F0] pb-1">
                Executive Performance Summary
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Class Average:</span>
                <strong className="text-gray-900 font-mono">{avgScore} pts</strong>
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Fastest Completion:</span>
                <strong className="text-gray-900 font-mono">
                  {fastestTime !== null ? `${fastestTime}s` : "--"}
                </strong>
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Submission Ratio:</span>
                <strong className="text-emerald-700 font-mono">{successRatio}%</strong>
              </div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Auto-Refresh Status:</span>
                <span className="text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
            </div>
          </div>
        </AnimatedSection>
      </main>
    </Page>
  );
}

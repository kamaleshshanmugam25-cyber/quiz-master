import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { apiUrl } from "../config";
import { Page, Header } from "./AdminPanel";
import { AnimatedCard, AnimatedModal, AnimatedSection } from "../components/MotionContainers";
import { MOTION_EASE } from "../components/PageTransition";
import logo from "../assets/VDlogo.png";

// Material UI Icons
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import SearchIcon from "@mui/icons-material/Search";
import QuizIcon from "@mui/icons-material/Quiz";
import TimerIcon from "@mui/icons-material/Timer";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import LayersIcon from "@mui/icons-material/Layers";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import AddIcon from "@mui/icons-material/Add";

export default function QuizManagement() {
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  const [sets, setSets] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState("all"); // 'all' | 'selected' | 'large'

  useEffect(() => {
    if (!token) return navigate("/admin-login");

    axios
      .get(apiUrl("api/quizsets/"), {
        headers: {
          Authorization: `Token ${token}`,
        },
      })
      .then((r) => setSets(r.data || []))
      .catch((e) => {
        if (e.response?.status === 401) {
          navigate("/admin-login");
        }
      })
      .finally(() => setFetching(false));
  }, [token, navigate]);

  const toggle = (s) => {
    setSelected((p) =>
      p.find((x) => x.id === s.id) ? p.filter((x) => x.id !== s.id) : [...p, s]
    );
  };

  const selectAll = () => {
    if (selected.length === sets.length) {
      setSelected([]);
    } else {
      setSelected([...sets]);
    }
  };

  const created = (c) => {
    try {
      window.open(`${window.location.origin}/audience/${c}`, `aud_${c}`);
    } catch {}
    navigate(`/admin/active/${c}`);
  };

  const goLive = async () => {
    if (!selected.length) {
      setModal({
        type: "alert",
        msg: "Please select at least one quiz set to launch a session.",
      });
      return;
    }

    setLoading(true);

    try {
      const r = await axios.post(
        apiUrl("api/create_session/"),
        {
          quiz_set_ids: selected.map((s) => s.id),
        },
        {
          headers: {
            Authorization: `Token ${token}`,
          },
        }
      );

      created(r.data.code);
    } catch (e) {
      if (e.response?.status === 409) {
        const c = e.response.data?.code;
        setModal({
          type: "confirm",
          msg: `Session #${c} is already active. Do you want to resume it?`,
          onOk: () => created(c),
        });
      } else {
        setModal({
          type: "alert",
          msg: e.response?.data?.error || "Failed to create live session. Please try again.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = selected.reduce(
    (acc, s) => acc + (s.questions?.length || Number(s.question_count) || 10),
    0
  );
  const estMinutes = Math.max(1, Math.round((totalQuestions * 35) / 60));

  const filteredSets = sets.filter((s) => {
    const matchesSearch =
      !search ||
      String(s.title || "").toLowerCase().includes(search.toLowerCase()) ||
      String(s.id).includes(search);

    if (!matchesSearch) return false;

    if (filterTab === "selected") {
      return !!selected.find((x) => x.id === s.id);
    }
    if (filterTab === "large") {
      const qCount = s.questions?.length || Number(s.question_count) || 0;
      return qCount >= 5;
    }
    return true;
  });

  return (
    <Page>
      {/* ─── Header ─── */}
      <Header logo={logo} title="Host Live Session">
        <div className="flex items-center gap-3">
          {selected.length > 0 && (
            <div className="hidden sm:flex items-center gap-2 bg-[#E6F7FA] border border-[#0194B4] px-3 py-1 rounded-full text-xs font-mono font-bold text-[#01738D]">
              <span className="w-2 h-2 rounded-full bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] animate-ping" />
              <span>
                {selected.length} Set{selected.length > 1 ? "s" : ""} · {totalQuestions} Qs (~{estMinutes}m)
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={goLive}
            disabled={!selected.length || loading}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 rounded-xl text-[11px] sm:text-xs font-black transition-all shadow-md active:scale-95 whitespace-nowrap ${
              !selected.length || loading
                ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                : "bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] shadow-yellow-200/50"
            }`}
          >
            <RocketLaunchIcon sx={{ fontSize: 15 }} />
            <span>{loading ? "Launching…" : <>Launch <span className="hidden sm:inline">Live Session</span></>}</span>
          </button>
        </div>
      </Header>

      {/* ─── Modal Alert & Confirm ─── */}
      <AnimatePresence>
        {modal && (
          <AnimatedModal
            onBackdropClick={() => setModal(null)}
            backdropClassName="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[400] flex items-center justify-center p-4"
            panelClassName="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#fffbc2] text-[#0194B4] flex items-center justify-center mx-auto mb-3">
              <QuizIcon sx={{ fontSize: 24 }} />
            </div>
            <h3 className="text-base font-black text-slate-900 mb-1">
              {modal.type === "confirm" ? "Session Active" : "Host Live Notice"}
            </h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">{modal.msg}</p>
            {modal.type === "confirm" ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fn = modal.onOk;
                    setModal(null);
                    if (fn) fn();
                  }}
                  className="flex-1 py-2.5 bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] font-black rounded-xl text-xs font-bold transition-all shadow-sm"
                >
                  Enter Session
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Acknowledge
              </button>
            )}
          </AnimatedModal>
        )}
      </AnimatePresence>

      {/* ─── Main Content ─── */}
      <main className="flex-1 overflow-auto p-4 md:p-6 max-w-7xl mx-auto w-full">
        {/* Top 3 Interactive Feature Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {/* Card 1: Selected Sets */}
          <AnimatedCard index={0} className="bg-white border border-[#0194B4] rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#0194B4]">
                  Selected Banks
                </span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  {selected.length} <span className="text-xs font-bold text-slate-400">/ {sets.length}</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#E6F7FA] border border-[#0194B4] text-[#0194B4] flex items-center justify-center">
                <LayersIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {selected.length === 0 ? "Tap any set below to queue" : "Ready for room deployment"}
            </p>
          </AnimatedCard>

          {/* Card 2: Total Questions */}
          <AnimatedCard index={1} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-indigo-600">
                  Total Questions
                </span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  {totalQuestions} <span className="text-xs font-bold text-slate-400">Questions</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                <QuizIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Combined across selected sets</p>
          </AnimatedCard>

          {/* Card 3: Estimated Runtime */}
          <AnimatedCard index={2} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-emerald-600">
                  Estimated Match
                </span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  ~{estMinutes} <span className="text-xs font-bold text-slate-400">Minutes</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <TimerIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Calculated with 20s avg timer</p>
          </AnimatedCard>
        </div>

        {/* ─── Filter & Search Bar ─── */}
        <AnimatedSection delay={0.1} className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Left: Tab Buttons */}
          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            {[
              { key: "all", label: `All Sets (${sets.length})` },
              { key: "selected", label: `Selected (${selected.length})` },
              { key: "large", label: "5+ Questions" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  filterTab === tab.key
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={selectAll}
              className="text-xs font-bold text-[#0194B4] hover:text-[#01738D] hover:underline px-2 ml-1 whitespace-nowrap"
            >
              {selected.length === sets.length ? "Deselect All" : "Select All"}
            </button>
          </div>

          {/* Right: Search Box */}
          <div className="relative w-full md:w-72">
            <SearchIcon
              sx={{ fontSize: 16 }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search quiz sets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#0194B4] rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0194B4] transition-all"
            />
          </div>
        </AnimatedSection>

        {/* ─── Quiz Bank Deck List ─── */}
        {fetching ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-2xl p-4 animate-pulse">
                <div className="h-5 bg-slate-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-slate-100 rounded w-1/4" />
              </div>
            ))}
          </div>
        ) : filteredSets.length === 0 ? (
          <AnimatedSection delay={0.12} className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-10 text-center max-w-md mx-auto my-6">
            <QuizIcon sx={{ fontSize: 40 }} className="text-slate-300 mx-auto mb-3" />
            <h4 className="text-base font-black text-slate-800 mb-1">No Quiz Sets Found</h4>
            <p className="text-xs text-slate-500 mb-4">
              {search
                ? `No quiz sets match "${search}". Try resetting the search.`
                : "Your question bank is empty. Build a new quiz to host sessions."}
            </p>
            <button
              type="button"
              onClick={() => navigate("/admin/create-quiz")}
              className="px-4 py-2 bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] font-black rounded-xl text-xs font-bold transition-all"
            >
              + Create New Quiz
            </button>
          </AnimatedSection>
        ) : (
          <div className="space-y-3">
            {filteredSets.map((s, idx) => {
              const sel = !!selected.find((x) => x.id === s.id);
              const qCount = s.questions?.length || Number(s.question_count) || 10;

              return (
                <AnimatedCard
                  key={s.id}
                  index={idx}
                  baseDelay={0.12}
                  onClick={() => toggle(s)}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border cursor-pointer transition-colors gap-4 ${
                    sel
                      ? "bg-gradient-to-r from-[#F7FAFC] to-[#E6F7FA] border-[#0194B4] shadow-md ring-1 ring-[#0194B4]"
                      : "bg-white border-slate-200 hover:border-[#0194B4] hover:shadow-sm"
                  }`}
                >
                  {/* Left: Checkmark & Info */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Toggle Circle */}
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
                        sel
                          ? "bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] shadow-sm font-black"
                          : "border-2 border-slate-300 text-transparent"
                      }`}
                    >
                      {sel ? (
                        <CheckCircleIcon sx={{ fontSize: 18 }} />
                      ) : (
                        <RadioButtonUncheckedIcon sx={{ fontSize: 16 }} className="text-slate-300" />
                      )}
                    </div>

                    {/* Question Count Badge */}
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col items-center justify-center flex-shrink-0">
                      <span className="font-mono font-black text-base text-slate-900 leading-none">
                        {qCount}
                      </span>
                      <span className="text-[9px] font-mono font-bold text-slate-400 uppercase mt-0.5">
                        Qs
                      </span>
                    </div>

                    {/* Title & Metadata */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-black text-slate-900 truncate">{s.title}</h3>
                        {sel && (
                          <span className="bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] text-[9px] font-mono font-bold px-2 py-0.5 rounded-full uppercase">
                            QUEUED
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 flex-wrap">
                        <span className="font-mono font-semibold text-slate-600">
                          {qCount} question{qCount !== 1 ? "s" : ""}
                        </span>
                        <span>•</span>
                        <span>~20s timer</span>
                        <span>•</span>
                        <span className="text-emerald-600 font-semibold">Verified Bank</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Action Button */}
                  <div className="flex items-center justify-end flex-shrink-0">
                    <span
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        sel
                          ? "bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] shadow-sm font-black"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                      }`}
                    >
                      {sel ? "Selected" : "+ Add to Session"}
                    </span>
                  </div>
                </AnimatedCard>
              );
            })}
          </div>
        )}

        {/* ─── Bottom Sticky Launch Deck ─── */}
        <AnimatePresence>
          {selected.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.24, ease: MOTION_EASE }}
              className="sticky bottom-2 sm:bottom-4 mt-6 z-20"
            >
              <div className="bg-slate-900 text-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 md:p-5 shadow-2xl border border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3 w-full md:w-auto min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] flex items-center justify-center flex-shrink-0 shadow-lg shadow-yellow-200/50">
                    <RocketLaunchIcon sx={{ fontSize: 20 }} style={{ color: "#172B3A" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-white">Live Session Ready</span>
                      <span className="bg-emerald-500 text-white text-[9px] font-mono font-bold px-2 py-0.5 rounded-full uppercase whitespace-nowrap">
                        ● Staged
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs mt-0.5" style={{ color: "#CBD5E1" }}>
                      {selected.length} Quiz Set{selected.length > 1 ? "s" : ""} queued ({totalQuestions} Total Questions, ~{estMinutes} mins)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => setSelected([])}
                    style={{ color: "#E2E8F0" }}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Clear<span className="hidden sm:inline"> Selection</span>
                  </button>

                  <button
                    type="button"
                    onClick={goLive}
                    disabled={loading}
                    className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-4 sm:px-6 py-2.5 bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] rounded-2xl text-xs font-black transition-all shadow-lg shadow-yellow-200/50 active:scale-95 whitespace-nowrap"
                  >
                    <PlayArrowIcon sx={{ fontSize: 18 }} />
                    <span>{loading ? "Launching Room…" : "Launch Room Now"}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </Page>
  );
}

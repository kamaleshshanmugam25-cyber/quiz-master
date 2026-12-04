import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { apiUrl } from "../config";
import { Page } from "./AdminPanel";
import { AnimatedCard, AnimatedModal, AnimatedSection } from "../components/MotionContainers";
import AdminPageHeader from "../components/AdminPageHeader";

// Material UI Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import QuizIcon from "@mui/icons-material/Quiz";
import LayersIcon from "@mui/icons-material/Layers";
import TimerIcon from "@mui/icons-material/Timer";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";

export default function Library() {
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("authToken"), []);
  const [sets, setSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);
  const [alert, setAlert] = useState(null);
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState("all"); // 'all' | 'large' | 'short'

  useEffect(() => {
    if (!token) return navigate("/admin-login");

    const cached = localStorage.getItem("quizsets_cache");
    if (cached) {
      try {
        setSets(JSON.parse(cached));
        setLoading(false);
      } catch {}
    }

    axios
      .get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } })
      .then((r) => {
        setSets(r.data || []);
        localStorage.setItem("quizsets_cache", JSON.stringify(r.data || []));
      })
      .catch((e) => {
        if (e.response?.status === 401) navigate("/admin-login");
      })
      .finally(() => setLoading(false));
  }, [token, navigate]);

  const del = async () => {
    try {
      await axios.delete(apiUrl(`api/quizsets/${confirm.id}/`), {
        headers: { Authorization: `Token ${token}` },
      });
      setSets((prev) => prev.filter((s) => s.id !== confirm.id));
      const cached = JSON.parse(localStorage.getItem("quizsets_cache") || "[]");
      localStorage.setItem(
        "quizsets_cache",
        JSON.stringify(cached.filter((s) => s.id !== confirm.id))
      );
      setConfirm(null);
      setAlert({ ok: true, msg: "Quiz set deleted successfully" });
    } catch {
      setAlert({ ok: false, msg: "Could not delete this quiz set" });
    }
  };

  const totalQuestions = sets.reduce(
    (acc, s) => acc + (s.questions?.length || Number(s.question_count) || 10),
    0
  );

  const filteredSets = sets.filter((s) => {
    const qCount = s.questions?.length || Number(s.question_count) || 10;
    const matchesSearch =
      !search ||
      String(s.title || "").toLowerCase().includes(search.toLowerCase()) ||
      String(s.id).includes(search);

    if (!matchesSearch) return false;

    if (filterTab === "large") return qCount >= 5;
    if (filterTab === "short") return qCount < 5;
    return true;
  });

  return (
    <Page>


      {/* ─── Alert Toast ─── */}
      {alert && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[300] px-5 py-3 rounded-2xl shadow-xl text-xs font-bold text-white flex items-center gap-2 animate-bounce ${
            alert.ok ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          <span>{alert.ok ? "OK" : "Notice"}</span>
          <span>{alert.msg}</span>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="ml-2 hover:opacity-80 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* ─── Delete Confirmation Modal ─── */}
      <AnimatePresence>
        {confirm && (
          <AnimatedModal
            onBackdropClick={() => setConfirm(null)}
            backdropClassName="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[400] flex items-center justify-center p-4"
            panelClassName="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <DeleteOutlineIcon sx={{ fontSize: 24 }} />
            </div>
            <h3 className="text-base font-black text-slate-900 mb-1">Delete Quiz Set?</h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              Are you sure you want to permanently delete{" "}
              <span className="font-bold text-slate-800">"{confirm.title}"</span>? This action cannot be
              undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={del}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Delete
              </button>
            </div>
          </AnimatedModal>
        )}
      </AnimatePresence>

      {/* ─── Main Content ─── */}
      <main className="flex-1 overflow-auto p-4 md:p-6 max-w-7xl mx-auto w-full">
        {/* ─── Top Page Intro & Actions ─── */}
        <AdminPageHeader
          icon={<LibraryBooksIcon sx={{ fontSize: 18 }} />}
          title="Quiz Library"
          subtitle="Browse, edit, organize, and launch your saved quiz banks"
          className="mb-5"
        >
          {!loading && sets.length > 0 && (
            <div className="hidden sm:flex items-center gap-2 bg-[#E6F7FA] border border-[#0194B4] px-3 py-1 rounded-full text-xs font-mono font-bold text-[#01738D]">
              <LibraryBooksIcon sx={{ fontSize: 14 }} />
              <span>
                {sets.length} Set{sets.length !== 1 ? "s" : ""} · {totalQuestions} Questions Vault
              </span>
            </div>
          )}

          {filteredSets.length > 0 && (
            <button
              type="button"
              onClick={() => navigate("/admin/create-quiz")}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] rounded-xl text-xs font-extrabold transition-all shadow-md active:scale-95"
            >
              <AddIcon sx={{ fontSize: 16 }} />
              <span>Create New Quiz</span>
            </button>
          )}
        </AdminPageHeader>
        {/* Top 3 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {/* Card 1 */}
          <AnimatedCard index={0} className="bg-white border border-[#0194B4] rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#0194B4]">
                  Quiz Archives
                </span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  {sets.length} <span className="text-xs font-bold text-slate-400">Sets</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#E6F7FA] border border-[#0194B4] text-[#0194B4] flex items-center justify-center">
                <LayersIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Saved and reusable question banks</p>
          </AnimatedCard>

          {/* Card 2 */}
          <AnimatedCard index={1} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-indigo-600">
                  Question Vault
                </span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  {totalQuestions} <span className="text-xs font-bold text-slate-400">Questions</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                <QuizIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Ready for competition broadcast</p>
          </AnimatedCard>

          {/* Card 3: Quick Action */}
          <AnimatedCard
            index={2}
            onClick={() => navigate("/admin/quiz-management")}
            className="bg-gradient-to-br from-[#F7FAFC] to-amber-50 border border-[#0194B4] rounded-2xl p-4 shadow-sm cursor-pointer hover:border-[#0194B4] transition-all group"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#01738D]">
                  Quick Action
                </span>
                <div className="text-base font-black text-slate-900 mt-0.5 group-hover:text-[#0194B4] transition-colors">
                  Host Live Room →
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] flex items-center justify-center shadow-md">
                <PlayArrowIcon sx={{ fontSize: 20 }} />
              </div>
            </div>
            <p className="text-[11px] text-[#01738D]/80 mt-2">Launch live session with these sets</p>
          </AnimatedCard>
        </div>

        {/* ─── Search & Filter Bar ─── */}
        <AnimatedSection delay={0.1} className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            {[
              { key: "all", label: `All Sets (${sets.length})` },
              { key: "large", label: "5+ Questions" },
              { key: "short", label: "Short (<5 Qs)" },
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
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <SearchIcon
              sx={{ fontSize: 16 }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search quiz sets by title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#0194B4] rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0194B4] transition-all"
            />
          </div>
        </AnimatedSection>

        {/* ─── Grid of Executive Cards ─── */}
        {loading && sets.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 animate-pulse">
                <div className="h-5 bg-slate-200 rounded w-2/3 mb-3" />
                <div className="h-3 bg-slate-100 rounded w-1/3 mb-4" />
                <div className="h-8 bg-slate-100 rounded-xl" />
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
                : "Your library is empty. Create your first quiz now."}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSets.map((q, idx) => {
              const qCount = q.questions?.length || Number(q.question_count) || 10;

              return (
                <AnimatedCard
                  key={q.id}
                  index={idx}
                  baseDelay={0.12}
                  className="bg-white border border-slate-200 hover:border-[#0194B4] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between group"
                >
                  <div>
                    {/* Top Badges */}
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                      <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-[#0194B4] bg-[#E6F7FA] border border-[#0194B4] px-2.5 py-0.5 rounded-full">
                        Set #{String(idx + 1).padStart(2, "0")}
                      </span>

                      <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                        <QuizIcon sx={{ fontSize: 13 }} className="text-[#ca8a04]" />
                        <span>{qCount} Questions</span>
                      </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-base font-black text-slate-900 group-hover:text-[#0194B4] transition-colors line-clamp-2 mb-2">
                      {q.title}
                    </h3>

                    {/* Meta info */}
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-4 flex-wrap">
                      <span>~20s timer</span>
                      <span>•</span>
                      <span className="text-emerald-600 font-semibold">Verified</span>
                      <span>•</span>
                      <span className="font-mono">ID #{q.id}</span>
                    </div>
                  </div>

                  {/* Card Action Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {/* Host Live Button */}
                    <button
                      type="button"
                      onClick={() => navigate("/admin/quiz-management")}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-[#E6F7FA] hover:bg-[#fffbc2] border border-[#0194B4] text-[#01738D] rounded-xl text-xs font-bold transition-all active:scale-95"
                    >
                      <PlayArrowIcon sx={{ fontSize: 14 }} />
                      <span>Host Live</span>
                    </button>

                    {/* Edit Button */}
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/quiz-set/${q.id}/edit`)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                      title="Edit Quiz Set"
                    >
                      <EditIcon sx={{ fontSize: 16 }} />
                    </button>

                    {/* Delete Button */}
                    <button
                      type="button"
                      onClick={() => setConfirm({ id: q.id, title: q.title })}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete Quiz Set"
                    >
                      <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                    </button>
                  </div>
                </AnimatedCard>
              );
            })}
          </div>
        )}
      </main>
    </Page>
  );
}

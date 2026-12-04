  import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";

  import { useParams, useNavigate } from "react-router-dom";

  import axios from "axios";

  import { apiUrl, wsUrl } from "../config";

  import AdminSidebar from "../components/AdminSidebar";

  import AdminPageHeader from "../components/AdminPageHeader";

  import { useIsInsideAdminLayout } from "../context/AdminUIContext";

  import PlayArrowIcon from "@mui/icons-material/PlayArrow";

  import SkipNextIcon from "@mui/icons-material/SkipNext";

  import StopIcon from "@mui/icons-material/Stop";

  import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";

  import PeopleIcon from "@mui/icons-material/People";

  import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";

  import EditNoteIcon from "@mui/icons-material/EditNote";

  import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";

  import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";

  import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";

  import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

  import QuizIcon from "@mui/icons-material/Quiz";

  import BarChartIcon from "@mui/icons-material/BarChart";

  import GroupsIcon from "@mui/icons-material/Groups";

  import AddIcon from "@mui/icons-material/Add";

  import SaveIcon from "@mui/icons-material/Save";

  import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

  import CloudUploadIcon from "@mui/icons-material/CloudUpload";

  import CloseIcon from "@mui/icons-material/Close";

  import { AVATARS } from "../assets/Avatar";
  import { AnimatePresence, motion } from "framer-motion";
  import { Radio } from "lucide-react";
  import VideoLoader from "../components/VideoLoader";
  import LiveAvatar from "../components/LiveAvatar";
  import QuestionImageField from "../components/QuestionImageField";
  import {
    computeCountdownDeadlines,
    getCountdownPhaseState,
  } from "../utils/countdownSync";
  import {
    DEFAULT_QUESTION_IMAGE_PATH,
    getDefaultQuestionImageSrc,
    isDefaultQuestionImage,
    normalizeQuestionImageForSave,
    readQuestionImageFile,
    resolveQuestionImageSrc,
  } from "../utils/questionImage";

  import {

    mergeParticipants,

    removeParticipant,

    updateParticipantAvatar,

    updateParticipantAvatarUrl,

    updateParticipantScore,

    upsertParticipant,

  } from "../realtimeParticipants";



  const COLORS = ["bg-[#F4BE38]", "bg-[#F4BE38]", "bg-[#F4BE38]", "bg-[#F4BE38]"];

  const BAR_COLORS = ["bg-yellow-400", "bg-yellow-400", "bg-yellow-400", "bg-yellow-400"];



  const AVATAR_PALETTES = [

    { bg: "bg-[#F4BE38]",   ring: "ring-yellow-300",   text: "text-white" },

    { bg: "bg-emerald-500", ring: "ring-emerald-300", text: "text-white" },

    { bg: "bg-[#F4BE38]", ring: "ring-yellow-300",  text: "text-white" },

    { bg: "bg-violet-500", ring: "ring-violet-300",  text: "text-white" },

    { bg: "bg-pink-500",   ring: "ring-pink-300",    text: "text-white" },

    { bg: "bg-cyan-500",   ring: "ring-cyan-300",    text: "text-white" },

    { bg: "bg-amber-500",  ring: "ring-amber-300",   text: "text-white" },

    { bg: "bg-rose-500",   ring: "ring-rose-300",    text: "text-white" },

  ];

 

  function paletteFor(username = "") {

    let h = 0;

    for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) & 0xffffffff;

    return AVATAR_PALETTES[Math.abs(h) % AVATAR_PALETTES.length];

  }



  // Returns a valid avatar img src for any participant — always falls back to avatar 0

  function getAvatarSrc(participant) {

    if (participant?.avatar_url && typeof participant.avatar_url === "string") {

      const v = participant._avatarVersion || 1;

      return `${participant.avatar_url}?v=${v}`;

    }

    const id = (participant?.avatar_id !== undefined && participant?.avatar_id !== null)

      ? Number(participant.avatar_id)

      : 0;

    return `${process.env.PUBLIC_URL}${AVATARS[id % AVATARS.length]}`;

  }



  function ParticipantBubble({ participant, isNew, isUpdated, onRemove }) {

    const palette = paletteFor(participant.username);

    const avatarSrc = getAvatarSrc(participant);



    return (

      <div

        className={`

          relative flex flex-col items-center gap-0.5 transition-all duration-500 group/bubble

          ${isNew ? "animate-[bubblePop_0.4s_cubic-bezier(0.34,1.56,0.64,1)_both]" : ""}

          ${isUpdated ? "animate-[bubbleWiggle_0.5s_ease-in-out]" : ""}

        `}

      >

        <div

          className={`

            relative w-9 h-9 rounded-full flex items-center justify-center

            ring-1 ring-offset-1 ${palette.bg} ${palette.ring} ${palette.text}

            font-bold text-[10px] shadow-sm transition-all duration-300

            ${isUpdated ? "scale-110" : "scale-100"}

          `}

        >

          <LiveAvatar

            src={avatarSrc}

            alt={participant.username}

            size={36}

            badgePosition="top-left"

            seed={participant.username}

            interactive={false}

          />

          <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-400 border border-white rounded-full" />

          {onRemove && (

            <button

              onClick={(e) => { e.stopPropagation(); onRemove(participant); }}

              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white

                flex items-center justify-center opacity-0 group-hover/bubble:opacity-100

                transition-opacity duration-150 shadow-sm hover:bg-[#DC2626] z-10"

              title={`Remove ${participant.username}`}

            >

              <svg width="8" height="8" viewBox="0 0 10 10" fill="none">

                <path d="M2 2l6 6M8 2l-6 6" stroke="white" strokeWidth="1.8" strokeLinecap="round"/>

              </svg>

            </button>

          )}

        </div>

        <span className="text-[8px] font-semibold text-gray-500 max-w-[40px] truncate text-center leading-tight">

          {participant.username}

        </span>

        <style>{`

          @keyframes bubblePop {

            0%   { opacity: 0; transform: scale(0) translateY(8px); }

            70%  { transform: scale(1.15) translateY(-4px); }

            100% { opacity: 1; transform: scale(1) translateY(0); }

          }

          @keyframes bubbleWiggle {

            0%   { transform: scale(1) rotate(0deg); }

            20%  { transform: scale(1.12) rotate(-6deg); }

            40%  { transform: scale(1.12) rotate(6deg); }

            60%  { transform: scale(1.08) rotate(-3deg); }

            80%  { transform: scale(1.04) rotate(2deg); }

            100% { transform: scale(1) rotate(0deg); }

          }

        `}</style>

      </div>

    );

  }



  function ReactionToast() {

    return null; // All emoji reaction popups disabled in host

  }



  function TimerRing({ timeLeft, total }) {

    const r = 30;

    const circ = 2 * Math.PI * r;

    const pct = total > 0 ? timeLeft / total : 0;

    const danger = timeLeft <= 5;

    const warn = timeLeft <= Math.floor(total / 2);

    const stroke = danger ? "#ef4444" : warn ? "#f59e0b" : "#eab308";



    return (

      <div className="relative w-16 h-16 flex-shrink-0">

        <svg className="-rotate-90 w-full h-full" viewBox="0 0 72 72">

          <circle cx="36" cy="36" r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />

          <circle

            cx="36" cy="36" r={r}

            fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round"

            strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}

            style={{ transition: "stroke-dashoffset 0.8s linear, stroke 0.3s" }}

          />

        </svg>

        <div className="absolute inset-0 flex items-center justify-center">

          <span className="text-base font-black tabular-nums" style={{ color: stroke }}>{timeLeft}</span>

        </div>

      </div>

    );

  }



  const emptyChoice = () => ({ text: "", is_correct: false });



  function AddQuestionModal({ sessionCode, token, onClose, onAdded, defTimer = 20 }) {

    const [mode, setMode] = useState(null);

    const [uploading, setUploading] = useState(false);

    const [saving, setSaving] = useState(false);

    const [toast, setToast] = useState(null);

    const [questions, setQuestions] = useState([

      { text: "", timer_seconds: defTimer, image: DEFAULT_QUESTION_IMAGE_PATH, choices: [emptyChoice(), emptyChoice()] },

    ]);

    const [libSets, setLibSets] = useState([]);

    const [libLoading, setLibLoading] = useState(false);

    const [libImporting, setLibImporting] = useState(null);



    const showToast = (msg, ok = true) => {

      setToast({ msg, ok });

      setTimeout(() => setToast(null), 3500);

    };



    const addQ = () => setQuestions((p) => [...p, { text: "", timer_seconds: defTimer, image: DEFAULT_QUESTION_IMAGE_PATH, choices: [emptyChoice(), emptyChoice()] }]);

    const updQ = (i, v) => setQuestions((p) => p.map((q, idx) => idx === i ? v : q));

    const delQ = (i) => setQuestions((p) => p.filter((_, idx) => idx !== i));

    const setCorrect = (qi, ci) => updQ(qi, { ...questions[qi], choices: questions[qi].choices.map((c, idx) => ({ ...c, is_correct: idx === ci })) });

    const updChoice = (qi, ci, text) => updQ(qi, { ...questions[qi], choices: questions[qi].choices.map((c, idx) => idx === ci ? { ...c, text } : c) });

    const addChoice = (qi) => updQ(qi, { ...questions[qi], choices: [...questions[qi].choices, emptyChoice()] });

    const delChoice = (qi, ci) => updQ(qi, { ...questions[qi], choices: questions[qi].choices.filter((_, idx) => idx !== ci) });



    const openLibrary = async () => {

      setMode("library");

      setLibLoading(true);

      try {

        const res = await axios.get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } });

        setLibSets(res.data || []);

      } catch { showToast("Failed to load library", false); }

      finally { setLibLoading(false); }

    };



    const importFromLibrary = async (setId) => {

      setLibImporting(setId);

      try {

        const res = await axios.get(apiUrl(`api/quizsets/${setId}/`), { headers: { Authorization: `Token ${token}` } });

        const qs = (res.data.questions || []).map((q) => ({

          text: q.text,

          timer_seconds: q.timer_seconds || defTimer,

          image: normalizeQuestionImageForSave(q.image),

          choices: (q.choices || []).map((c) => ({ text: c.text, is_correct: c.is_correct })),

        }));

        if (!qs.length) { showToast("This set has no questions", false); return; }

        await axios.post(

          apiUrl(`api/session/${sessionCode}/add-questions/`),

          { questions: qs },

          { headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" } }

        );

        showToast(`${qs.length} question${qs.length !== 1 ? "s" : ""} added`);

        setTimeout(() => { onAdded?.(); onClose(); }, 900);

      } catch (e) {

        showToast(e.response?.data?.error || "Failed to import", false);

      } finally { setLibImporting(null); }

    };



    const handlePdf = async (file) => {

      if (!file) return;

      setUploading(true);

      try {

        const form = new FormData(); form.append("file", file);

        const res = await fetch(apiUrl("api/quiz/upload-pdf/"), { method: "POST", headers: { Authorization: `Token ${token}` }, body: form });

        if (!res.ok) throw new Error();

        const data = await res.json();

        setQuestions((data.questions || []).map((q) => ({ ...q, timer_seconds: defTimer, image: normalizeQuestionImageForSave(q.image) })));

        setMode("create");

        showToast("PDF imported");

      } catch { showToast("Failed to import PDF", false); }

      finally { setUploading(false); }

    };



    const save = async () => {

      for (let i = 0; i < questions.length; i++) {

        const q = questions[i];

        if (!q.text.trim()) { showToast(`Q${i + 1}: Enter question text`, false); return; }

        if (q.choices.length < 2) { showToast(`Q${i + 1}: Need at least 2 options`, false); return; }

        if (q.choices.some((c) => !c.text.trim())) { showToast(`Q${i + 1}: Fill all option texts`, false); return; }

        if (!q.choices.some((c) => c.is_correct)) { showToast(`Q${i + 1}: Select correct answer`, false); return; }

      }

      setSaving(true);

      try {

        const normalizedQuestions = questions.map((q) => ({
          ...q,
          image: normalizeQuestionImageForSave(q.image),
        }));

        await axios.post(

          apiUrl(`api/session/${sessionCode}/add-questions/`),

          { questions: normalizedQuestions },

          { headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" } }

        );

        showToast("Questions added");

        setTimeout(() => { onAdded?.(); onClose(); }, 900);

      } catch (e) {

        showToast(e.response?.data?.error || "Failed to add questions", false);

      } finally { setSaving(false); }

    };



    return (

      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4"

        style={{ background: "rgba(15,23,42,0.55)", backdropFilter: "blur(4px)" }}

      >

        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-[modalPop_0.22s_cubic-bezier(0.34,1.56,0.64,1)_both]">

          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F4BE38] border-b border-[#0194B4] flex-shrink-0">

            <div className="flex items-center gap-2">

              <AddCircleOutlineIcon sx={{ fontSize: 18 }} className="text-white" />

              <span className="text-sm font-black text-white">Add Question to Session</span>

            </div>

            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors text-white">

              <CloseIcon sx={{ fontSize: 18 }} />

            </button>

          </div>



          {toast && (

            <div className={`mx-4 mt-3 px-4 py-2 rounded-xl text-xs font-semibold text-white text-center flex-shrink-0 ${toast.ok ? "bg-green-600" : "bg-[#DC2626]"}`}>

              {toast.msg}

            </div>

          )}



          {mode === "library" ? (

            <>

            <div className="flex-1 overflow-auto p-4">

              <div className="flex items-center justify-between mb-3">

                <span className="text-xs font-bold text-gray-700">Select a Quiz Set to Import</span>

                <span className="text-[10px] text-gray-400">Adds all questions to this session only</span>

              </div>

              {libLoading ? (

                <div className="flex items-center justify-center py-12">

                  <div className="w-6 h-6 border-2 border-[#0194B4] border-t-yellow-500 rounded-full animate-spin" />

                </div>

              ) : libSets.length === 0 ? (

                <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-300">

                  <LibraryBooksIcon sx={{ fontSize: 36 }} />

                  <p className="text-xs font-medium text-gray-400">No quiz sets in library</p>

                </div>

              ) : (

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                  {libSets.map((s) => (

                    <button

                      key={s.id}

                      onClick={() => importFromLibrary(s.id)}

                      disabled={!!libImporting}

                      className="flex items-center gap-3 p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0194B4] hover:bg-[#E6F7FA] text-left transition-all disabled:opacity-50 group"

                    >

                      <div className="w-9 h-9 rounded-lg bg-[#fffbc2] group-hover:bg-yellow-100 flex items-center justify-center flex-shrink-0 transition-colors">

                        {libImporting === s.id

                          ? <div className="w-4 h-4 border-2 border-[#0194B4] border-t-yellow-500 rounded-full animate-spin" />

                          : <LibraryBooksIcon sx={{ fontSize: 18 }} className="text-[#0194B4]" />}

                      </div>

                      <div className="min-w-0">

                        <p className="text-xs font-bold text-gray-800 truncate">{s.title}</p>

                        <p className="text-[10px] text-gray-400 mt-0.5">{s.questions?.length ?? 0} question{(s.questions?.length ?? 0) !== 1 ? "s" : ""}</p>

                      </div>

                    </button>

                  ))}

                </div>

              )}

            </div>

            <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex-shrink-0">

              <button onClick={() => setMode(null)} className="text-xs text-gray-500 hover:text-gray-700 font-medium transition-colors">

                ← Back

              </button>

            </div>

            </>

          ) : !mode ? (

            <div className="flex flex-col items-center justify-center gap-4 p-8 flex-1">

              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Choose how to add</p>

              <div className="flex gap-3 w-full max-w-lg flex-wrap justify-center">

                <button

                  onClick={() => setMode("create")}

                  className="flex-1 min-w-[120px] flex flex-col items-center gap-3 p-5 rounded-2xl border-2 border-[#0194B4] hover:border-[#0194B4] hover:bg-[#E6F7FA] transition-all group"

                >

                  <div className="w-12 h-12 rounded-xl bg-[#fffbc2] group-hover:bg-yellow-100 flex items-center justify-center transition-colors">

                    <EditNoteIcon sx={{ fontSize: 24 }} className="text-[#0194B4]" />

                  </div>

                  <div className="text-center">

                    <p className="text-xs font-bold text-gray-800">Create Manually</p>

                    <p className="text-[10px] text-gray-400 mt-0.5">Write questions yourself</p>

                  </div>

                </button>

                <label className="flex-1 min-w-[120px] flex flex-col items-center gap-3 p-5 rounded-2xl border-2 border-[#0194B4] hover:border-[#0194B4] hover:bg-[#E6F7FA] transition-all group cursor-pointer">

                  <div className="w-12 h-12 rounded-xl bg-[#fffbc2] group-hover:bg-yellow-100 flex items-center justify-center transition-colors">

                    {uploading

                      ? <div className="w-5 h-5 border-2 border-[#0194B4] border-t-yellow-500 rounded-full animate-spin" />

                      : <PictureAsPdfIcon sx={{ fontSize: 24 }} className="text-[#0194B4]" />

                    }

                  </div>

                  <div className="text-center">

                    <p className="text-xs font-bold text-gray-800">{uploading ? "Uploading…" : "Upload PDF"}</p>

                    <p className="text-[10px] text-gray-400 mt-0.5">Generate from a document</p>

                  </div>

                  <input hidden type="file" accept="application/pdf" onChange={(e) => handlePdf(e.target.files?.[0])} />

                </label>

                <button

                  onClick={openLibrary}

                  className="flex-1 min-w-[120px] flex flex-col items-center gap-3 p-5 rounded-2xl border-2 border-violet-200 hover:border-violet-500 hover:bg-violet-50 transition-all group"

                >

                  <div className="w-12 h-12 rounded-xl bg-[#fffbc2] group-hover:bg-yellow-100 flex items-center justify-center transition-colors">

                    <LibraryBooksIcon sx={{ fontSize: 24 }} className="text-[#0194B4]" />

                  </div>

                  <div className="text-center">

                    <p className="text-xs font-bold text-gray-800">From Library</p>

                    <p className="text-[10px] text-gray-400 mt-0.5">Use a saved quiz set</p>

                  </div>

                </button>

              </div>

            </div>

          ) : (

            <>

              <div className="flex-1 overflow-auto p-4">

                <style>{`

                  .no-spinner::-webkit-inner-spin-button,

                  .no-spinner::-webkit-outer-spin-button { display: none; }

                  .no-spinner { -moz-appearance: textfield; appearance: textfield; }

                `}</style>



                <div className="flex items-center justify-between mb-3 flex-shrink-0">

                  <span className="text-xs font-bold text-gray-500">{questions.length} question{questions.length !== 1 ? "s" : ""} to add</span>

                  <label className="flex items-center gap-1 px-2.5 py-1.5 border border-[#0194B4] rounded-lg text-xs font-semibold text-[#0194B4] hover:bg-[#E6F7FA] cursor-pointer transition-colors">

                    <CloudUploadIcon sx={{ fontSize: 13 }} />

                    {uploading ? "Uploading…" : "Replace with PDF"}

                    <input hidden type="file" accept="application/pdf" onChange={(e) => handlePdf(e.target.files?.[0])} />

                  </label>

                </div>



                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                  {questions.map((q, qi) => (

                    <div key={qi} className="bg-white border border-[#E2E8F0] rounded-xl p-3 shadow-sm flex flex-col gap-2.5">

                      <div className="flex items-center justify-between">

                        <span className="text-[10px] font-bold text-[#0194B4] bg-[#E6F7FA] px-2 py-0.5 rounded-full">Q{qi + 1}</span>

                        <div className="flex items-center gap-1.5">

                          <div className="flex items-center border border-gray-200 rounded overflow-hidden focus-within:ring-1 focus-within:ring-yellow-400">

                            <input

                              type="number" min={5} max={300} value={q.timer_seconds}

                              onChange={(e) => updQ(qi, { ...q, timer_seconds: Number(e.target.value) })}

                              className="no-spinner w-8 px-1 py-1 text-[10px] text-center focus:outline-none"

                            />

                            <span className="text-[10px] text-gray-400 px-0.5 select-none">s</span>

                            <div className="flex flex-col border-l border-gray-200">

                              <button type="button"

                                onClick={() => updQ(qi, { ...q, timer_seconds: Math.min(300, q.timer_seconds + 1) })}

                                className="px-1 py-[2px] hover:bg-gray-100 text-gray-400 text-[7px] border-b border-gray-200 leading-none"

                              >▲</button>

                              <button type="button"

                                onClick={() => updQ(qi, { ...q, timer_seconds: Math.max(5, q.timer_seconds - 1) })}

                                className="px-1 py-[2px] hover:bg-gray-100 text-gray-400 text-[7px] leading-none"

                              >▼</button>

                            </div>

                          </div>

                          {questions.length > 1 && (

                            <button onClick={() => delQ(qi)} className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors">

                              <DeleteOutlineIcon sx={{ fontSize: 14 }} />

                            </button>

                          )}

                        </div>

                      </div>



                      <textarea

                        rows={2} value={q.text}

                        onChange={(e) => updQ(qi, { ...q, text: e.target.value })}

                        placeholder="Question text *"

                        className="w-full border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-[#0194B4]"

                      />

                      <QuestionImageField
                        compact
                        image={q.image}
                        onChange={(nextImage) => updQ(qi, { ...q, image: nextImage })}
                        onError={(msg) => showToast(msg, false)}
                        inputId={`host-modal-q-image-${qi}`}
                      />



                      <div className="space-y-1.5">

                        <p className="text-[10px] font-semibold text-gray-400">Options — ○ = correct</p>

                        {q.choices.map((c, ci) => (

                          <div key={ci} className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors ${c.is_correct ? "bg-green-50 border-green-300" : "bg-gray-50 border-gray-200"}`}>

                            <input type="radio" name={`modal_q${qi}`} checked={c.is_correct} onChange={() => setCorrect(qi, ci)}

                              className="accent-green-500 w-3.5 h-3.5 flex-shrink-0 cursor-pointer" />

                            <input value={c.text} onChange={(e) => updChoice(qi, ci, e.target.value)} placeholder={`Option ${ci + 1}`}

                              className="flex-1 bg-transparent text-xs text-gray-800 focus:outline-none min-w-0" />

                            {q.choices.length > 2 && (

                              <button onClick={() => delChoice(qi, ci)} className="text-gray-300 hover:text-red-400 text-base leading-none flex-shrink-0">×</button>

                            )}

                          </div>

                        ))}

                      </div>



                      <button onClick={() => addChoice(qi)} className="text-[10px] text-[#0194B4] hover:text-[#01738D] font-semibold flex items-center gap-0.5 self-start">

                        <AddIcon sx={{ fontSize: 12 }} /> Add Option

                      </button>

                    </div>

                  ))}



                  <button

                    onClick={addQ}

                    className="bg-white border-2 border-dashed border-[#0194B4] hover:border-[#0194B4] hover:bg-[#E6F7FA] rounded-xl flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:text-[#ca8a04] transition-all min-h-[140px]"

                  >

                    <AddIcon sx={{ fontSize: 28 }} />

                    <span className="text-xs font-semibold">Add Question</span>

                  </button>

                </div>

              </div>



              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50 flex-shrink-0">

                <button onClick={() => setMode(null)} className="text-xs text-gray-500 hover:text-gray-700 font-medium transition-colors">

                  ← Back

                </button>

                <button

                  onClick={save} disabled={saving}

                  className="flex items-center gap-1.5 px-4 py-2 bg-[#F4BE38] text-[#172B3A] hover:bg-[#0194B4] disabled:opacity-50 rounded-xl font-bold text-xs transition-colors shadow-sm active:scale-95"

                >

                  <SaveIcon sx={{ fontSize: 14 }} />

                  {saving ? "Adding…" : `Add ${questions.length} Question${questions.length !== 1 ? "s" : ""}`}

                </button>

              </div>

            </>

          )}

        </div>

        <style>{`

          @keyframes modalPop {

            0%   { opacity: 0; transform: scale(0.94) translateY(12px); }

            100% { opacity: 1; transform: scale(1) translateY(0); }

          }

        `}</style>

      </div>

    );

  }



  // ── Fixed: single clean component, no duplicate returns ──

  function AddQuestionBtn({ onClick, disabled = false }) {

    return (

      <button

        onClick={onClick}

        disabled={disabled}

        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#F4BE38] text-[#172B3A] hover:bg-[#0194B4] disabled:bg-gray-300 rounded-lg font-bold text-xs transition-colors shadow-sm active:scale-95"

      >

        <AddCircleOutlineIcon sx={{ fontSize: 13 }} />

        Add Q

      </button>

    );

  }



  function LiveLeaderboard({ sorted }) {

    const prevRanksRef = useRef({});

    const [movers, setMovers] = useState({});

    const tickRef = useRef(0);



    useEffect(() => {

      const newMovers = {};

      const tick = ++tickRef.current;

      sorted.forEach((p, i) => {

        const key = p.id ?? p.username;

        const prev = prevRanksRef.current[key];

        if (prev !== undefined && prev !== i) {

          newMovers[key] = prev > i ? "up" : "down";

        }

      });

      if (Object.keys(newMovers).length > 0) {

        setMovers(newMovers);

        setTimeout(() => { if (tickRef.current === tick) setMovers({}); }, 900);

      }

      const map = {};

      sorted.forEach((p, i) => { map[p.id ?? p.username] = i; });

      prevRanksRef.current = map;

    }, [sorted]);



    const RANK_STYLES = [

      { wrap: "bg-white border-[#0194B4]", name: "text-gray-800 font-black", score: "text-[#01738D]", glow: "shadow-md shadow-yellow-200/50" },

      { wrap: "bg-white border-gray-200", name: "text-gray-700 font-black", score: "text-[#0194B4]", glow: "shadow-sm" },

      { wrap: "bg-white border-gray-200", name: "text-gray-700 font-black", score: "text-[#0194B4]", glow: "shadow-sm" },

    ];

    const MEDALS = ["#1", "#2", "#3"];



    return (

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">

        <div className="px-4 py-3 flex items-center justify-between"

          style={{ background: "#F4BE38", borderBottom: "1px solid #0194B4" }}>

          <div className="flex items-center gap-2">

            <EmojiEventsIcon sx={{ fontSize: 16 }} className="text-yellow-300" />

            <span className="text-sm font-black text-[#172B3A] tracking-wide">Live Leaderboard</span>

          </div>

          <div className="flex items-center gap-1.5">

            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />

            <span className="text-[10px] text-[#01738D] font-medium">Live</span>

          </div>

        </div>



        {sorted.length === 0 ? (

          <div className="py-8 flex flex-col items-center gap-2 text-gray-300">

            <EmojiEventsIcon sx={{ fontSize: 32 }} />

            <p className="text-xs font-medium">Waiting for players…</p>

          </div>

        ) : (

          <div className="overflow-auto max-h-[240px]">

            {sorted.slice(0, 3).map((p, i) => {

              const key = p.id ?? p.username;

              const style = RANK_STYLES[i];

              const dir = movers[key];

              return (

                <div key={key} className={`mx-2 my-1.5 rounded-xl border px-3 py-2 flex items-center gap-2.5 transition-all duration-500 ${style.wrap} ${style.glow} ${dir === "up" ? "animate-[rankUp_0.5s_ease-out]" : ""} ${dir === "down" ? "animate-[rankDown_0.4s_ease-out]" : ""}`}>

                  <span className={`text-[10px] font-black w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${i === 0 ? "bg-[#F4BE38] text-[#172B3A] border border-[#0194B4]" : "bg-slate-100 text-slate-700 border border-slate-200"}`}>{MEDALS[i]}</span>

                  <img src={getAvatarSrc(p)} alt={p.username} className="w-6 h-6 rounded-full object-cover flex-shrink-0 border border-gray-200" />

                  <p className={`text-xs truncate flex-1 ${style.name}`}>{p.username}</p>

                  {dir && <span className={`text-[10px] font-bold flex-shrink-0 ${dir === "up" ? "text-green-600" : "text-red-400"}`}>{dir === "up" ? "▲" : "▼"}</span>}

                  <span className={`text-xs font-black flex-shrink-0 tabular-nums ${style.score}`}>

                    {p.score || 0}<span className="font-normal text-[9px] ml-0.5 opacity-60">pts</span>

                  </span>

                </div>

              );

            })}

            {sorted.slice(3).map((p, idx) => {

              const i = idx + 3;

              const key = p.id ?? p.username;

              const dir = movers[key];

              return (

                <div key={key} className={`flex items-center gap-2 px-3 py-2 border-b border-gray-50 hover:bg-[#E6F7FA]/40 transition-all duration-500 ${dir === "up" ? "animate-[rankUp_0.5s_ease-out]" : ""} ${dir === "down" ? "animate-[rankDown_0.4s_ease-out]" : ""}`}>

                  <span className="text-[10px] text-gray-400 w-5 text-center flex-shrink-0 font-bold">#{i + 1}</span>

                  <img src={getAvatarSrc(p)} alt={p.username} className="w-5 h-5 rounded-full object-cover flex-shrink-0 border border-gray-200" />

                  <p className="text-xs font-semibold text-gray-700 truncate flex-1">{p.username}</p>

                  {dir && <span className={`text-[10px] font-bold flex-shrink-0 ${dir === "up" ? "text-green-500" : "text-red-400"}`}>{dir === "up" ? "▲" : "▼"}</span>}

                  <span className="text-xs font-bold text-[#0194B4] flex-shrink-0 tabular-nums">

                    {p.score || 0}<span className="text-gray-400 font-normal ml-0.5 text-[9px]">pts</span>

                  </span>

                </div>

              );

            })}

          </div>

        )}

        <style>{`

          @keyframes rankUp {

            0%   { background-color: rgba(134,239,172,0.4); transform: translateX(-4px); }

            50%  { transform: translateX(2px); }

            100% { background-color: transparent; transform: translateX(0); }

          }

          @keyframes rankDown {

            0%   { background-color: rgba(252,165,165,0.3); transform: translateX(4px); }

            100% { background-color: transparent; transform: translateX(0); }

          }

        `}</style>

      </div>

    );

  }



  function LiveKeywordBroadcast({ onSend }) {

    const [open, setOpen] = useState(false);

    const [text, setText] = useState("");



    const send = () => {

      const trimmed = text.trim();

      if (!trimmed) return;

      onSend(trimmed);

      setText("");

      setOpen(false);

    };



    return (

      <div className="relative">

        {open && (

          <div className="absolute bottom-full mb-2 right-0 z-50 bg-white border border-[#0194B4] rounded-2xl shadow-xl p-3 flex gap-2 items-center w-64 animate-[modalPop_0.18s_cubic-bezier(0.34,1.56,0.64,1)_both]">

            <input

              autoFocus

              value={text}

              onChange={(e) => setText(e.target.value)}

              onKeyDown={(e) => { if (e.key === "Enter") send(); if (e.key === "Escape") setOpen(false); }}

              placeholder="Type a keyword…"

              className="flex-1 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0194B4] text-gray-800"

            />

            <button

              onClick={send}

              disabled={!text.trim()}

              className="flex items-center gap-1 px-2.5 py-1.5 bg-[#F4BE38] text-[#172B3A] hover:bg-[#0194B4] disabled:opacity-50 rounded-lg font-bold text-xs transition-colors"

            >

              Post

            </button>

          </div>

        )}

   

      </div>

    );

  }





  function HostActiveQuiz() {

    const { sessionCode: rawSessionCode } = useParams();

    const sessionCode = String(rawSessionCode || "").trim().toUpperCase();

    const navigate = useNavigate();

    const isInsideAdminLayout = useIsInsideAdminLayout();

    const token = useMemo(() => localStorage.getItem("authToken"), []);



    const [participants, setParticipants] = useState([]);

    const [phase, setPhase] = useState("lobby");
    const [startingGame, setStartingGame] = useState(false);
    const [gameStartInfo, setGameStartInfo] = useState(null);
    const [hostCountdownBeat, setHostCountdownBeat] = useState(5);
    const startingRef = useRef(false);

    const [currentQ, setCurrentQ] = useState(null);

    const [qIndex, setQIndex] = useState(0);

    const [timeLeft, setTimeLeft] = useState(0);

    const [counts, setCounts] = useState({});

    const [session, setSession] = useState(() => {

      const cached = localStorage.getItem(`session_cache_${sessionCode}`);

      return cached ? JSON.parse(cached) : null;

    });

    const [allQs, setAllQs] = useState(() => {

      const cached = localStorage.getItem(`session_cache_${sessionCode}`);

      if (!cached) return [];

      const data = JSON.parse(cached);

      return (data.quiz_sets || []).flatMap((sq) => sq.quiz_set?.questions || []);

    });

    const allQsRef = useRef(allQs);

    const [loading, setLoading] = useState(() => {

      return !localStorage.getItem(`session_cache_${sessionCode}`);

    });



    const [sessionReady, setSessionReady] = useState(false);



    const [newParticipantIds, setNewParticipantIds] = useState(new Set());

    const [updatedParticipantIds, setUpdatedParticipantIds] = useState(new Set());

    const prevParticipantsRef = useRef([]);



    const [reactions, setReactions] = useState([]);

    const [reactionLog, setReactionLog] = useState([]);

    const reactionIdRef = useRef(0);



    const wsRef = useRef(null);

    const timerRef = useRef(null);

    const timeLeftRef = useRef(0);

    const qIndexRef = useRef(0);

    const phaseRef = useRef("lobby");

    const autoBroadcastRef = useRef(false);

    const autoRevealTimeoutRef = useRef(null);

    const autoLeaderboardTimeoutRef = useRef(null);

    const autoQuestionClosedRef = useRef(() => {});

    const autoRunIdRef = useRef(0);

    const reconnectTimeoutRef = useRef(null);

    const [wsConnected, setWsConnected] = useState(false);

    const [autoBroadcast, setAutoBroadcast] = useState(false);

    const [autoModeState, setAutoModeState] = useState("idle");



    const [showAddModal, setShowAddModal] = useState(false);

    const [confirmRemove, setConfirmRemove] = useState(null); // participant pending removal

    const [liveImageSaving, setLiveImageSaving] = useState(false);
    const liveImageInputRef = useRef(null);

    const applyQuestionImageLocally = useCallback((questionId, nextImage) => {
      const normalized = normalizeQuestionImageForSave(nextImage);
      setAllQs((prev) => {
        const updated = prev.map((item) =>
          item.id === questionId ? { ...item, image: normalized } : item
        );
        allQsRef.current = updated;
        return updated;
      });
      setCurrentQ((prev) =>
        prev && (!questionId || prev.id === questionId)
          ? { ...prev, image: normalized }
          : prev
      );
    }, []);

    const updateLiveQuestionImage = useCallback(async (questionObj, nextImage) => {
      if (!questionObj?.id) return;
      const normalized = normalizeQuestionImageForSave(nextImage);
      setLiveImageSaving(true);
      applyQuestionImageLocally(questionObj.id, normalized);
      try {
        await axios.post(
          apiUrl(`api/session/${sessionCode}/questions/${questionObj.id}/image/`),
          { image: normalized },
          { headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" } }
        );
      } catch (err) {
        console.error("Failed to update live question image:", err);
      } finally {
        setLiveImageSaving(false);
      }
    }, [applyQuestionImageLocally, sessionCode, token]);



    const doRemoveParticipant = useCallback(async (participant) => {

      const username = participant.username;

      setParticipants((prev) => removeParticipant(prev, username));

      prevParticipantsRef.current = prevParticipantsRef.current.filter(

        (p) => (p.id ?? p.username) !== (participant.id ?? username)

      );

      try {

        await axios.post(apiUrl(`api/leave/${sessionCode}/`), { username });

      } catch {}

      send({ action: "kick", username });

    }, [sessionCode]);



    const removeParticipantFromSession = useCallback((participant) => {

      setConfirmRemove(participant);

    }, []);



    useEffect(() => {

      qIndexRef.current = qIndex;

    }, [qIndex]);



    useEffect(() => {

      phaseRef.current = phase;

    }, [phase]);



    useEffect(() => {

      autoBroadcastRef.current = autoBroadcast;

    }, [autoBroadcast]);



    const applyParticipants = useCallback((incoming) => {

      setParticipants((current) => {

        const next = mergeParticipants(current, incoming);

        const previousSnapshot = prevParticipantsRef.current;

        const prevMap = new Map(previousSnapshot.map((p) => [p.id ?? p.username, p]));

        const newIds = new Set();

        const updIds = new Set();



        next.forEach((p) => {

          const key = p.id ?? p.username;

          const existing = prevMap.get(key);

          if (!existing) {

            newIds.add(key);

          } else if (existing.username !== p.username || existing.avatar_url !== p.avatar_url || existing.avatar_id !== p.avatar_id || existing.score !== p.score) {

            updIds.add(key);

          }

        });



        if (newIds.size > 0) { setNewParticipantIds(newIds); setTimeout(() => setNewParticipantIds(new Set()), 600); }

        if (updIds.size > 0) { setUpdatedParticipantIds(updIds); setTimeout(() => setUpdatedParticipantIds(new Set()), 700); } 

        prevParticipantsRef.current = next;



        if (

          current.length === next.length &&

          current.every((p, i) => JSON.stringify(p) === JSON.stringify(next[i]))

        ) return current;

        return next;

      });

    }, []);



    const pushReaction = useCallback((emoji, username) => {

      const id = ++reactionIdRef.current;

      const entry = { id, emoji, username, ts: Date.now() };

      setReactions((prev) => [...prev.slice(-4), entry]);

      setReactionLog((prev) => [...prev.slice(-99), entry]);

      setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 2500);

    }, []);



    const pushReactionRef = useRef(pushReaction);

    useEffect(() => { pushReactionRef.current = pushReaction; }, [pushReaction]);



    // Load session

    useEffect(() => {

      if (!token) return navigate("/admin-login");

      axios

        .get(apiUrl(`api/session/${sessionCode}/`), { headers: { Authorization: `Token ${token}` } })

        .then((r) => {

          setSession(r.data);

          const qs = (r.data.quiz_sets || []).flatMap((sq) => sq.quiz_set?.questions || []);

          setAllQs(qs);

          allQsRef.current = qs;

          if (r.data?.state === "starting" && r.data?.game_start) {
            setGameStartInfo(r.data.game_start);
            setPhase("starting");
            startingRef.current = true;
            setStartingGame(true);
          } else if (r.data?.started && !r.data?.finished && r.data?.state === "waiting") {
            setPhase("hold");
          }

          localStorage.setItem(`session_cache_${sessionCode}`, JSON.stringify(r.data));

          setLoading(false);

          setSessionReady(true);

        })

        .catch(() => navigate("/admin/quiz-management"));

    }, [sessionCode, token, navigate]);



    // Poll participants every 3s

    useEffect(() => {

      const poll = () =>

        axios

          .get(apiUrl(`api/session/${sessionCode}/participants/`), { headers: { Authorization: `Token ${token}` } })

          .then((r) => {

            console.log("POLL PARTICIPANTS:", JSON.stringify(r.data));

            applyParticipants(r.data || []);

          });

      poll();

      const t = setInterval(poll, 6000);

      return () => clearInterval(t);

    }, [sessionCode, token, applyParticipants]);



    // WebSocket — only opens after server confirms session exists

    useEffect(() => {

      if (!sessionReady) return;



      let ws;

      let cancelled = false;



      const connect = () => {

        if (cancelled) return;

        const wsToken = localStorage.getItem("authToken") || "";
        const wsPath = wsToken
          ? `ws/quiz/${sessionCode}/?token=${encodeURIComponent(wsToken)}`
          : `ws/quiz/${sessionCode}/`;
        ws = new WebSocket(wsUrl(wsPath));

        wsRef.current = ws;

        ws.onopen = () => {

          setWsConnected(true);

          console.log("WS CONNECTED: host quiz socket");

          send({ action: "join", username: "Host", role: "host", token: wsToken });

          send({ action: "get_state", username: "Host" });

        };

        ws.onmessage = (e) => {

          try {

            const d = JSON.parse(e.data);

            if (d.type === "graph_update" || d.type === "question_closed") {

              setCounts(d.counts || {});

            }

            if (d.type === "question_closed") {

              autoQuestionClosedRef.current(d);

            }

            if ((d.type === "current_state" || d.type === "sync_state") && d.status === "waiting" && d.session_active && phaseRef.current === "lobby") {
              setPhase("hold");
            }

            if (d.type === "game_start" || ((d.type === "current_state" || d.type === "sync_state") && d.status === "starting")) {
              setGameStartInfo((prev) =>
                prev?.started_at_ms && d.started_at_ms && prev.started_at_ms === d.started_at_ms
                  ? prev
                  : d
              );
              setPhase("starting");
              startingRef.current = true;
              setStartingGame(true);
            }

            if ((d.type === "question" || ((d.type === "current_state" || d.type === "sync_state") && d.status === "question")) && d.question) {

              const index = allQsRef.current.findIndex((q) => q.id === d.question.id);

              const t = Number(d.expires_in) || Number(d.question.timer_seconds) || 20;

              setStartingGame(false);
              startingRef.current = false;

              setCurrentQ(d.question);

              if (index >= 0) setQIndex(index);

              setPhase("question");

              setTimeLeft(t);

              timeLeftRef.current = t;

            }

            if (d.type === "correct_revealed" || ((d.type === "current_state" || d.type === "sync_state") && (d.status === "answer_reveal" || d.status === "closed"))) {

              if (d.question) setCurrentQ(d.question);

              setCounts(d.counts || {});

              setTimeLeft(0);

              timeLeftRef.current = 0;

              setPhase("reveal");

            }

            if (d.type === "leaderboard_shown" || ((d.type === "current_state" || d.type === "sync_state") && d.status === "leaderboard")) {

              if (d.question) setCurrentQ(d.question);

              setCounts(d.counts || {});

              setTimeLeft(0);

              timeLeftRef.current = 0;

              setPhase("leaderboard");

            }

            if (d.type === "session_ended" || d.type === "session_finished" || ((d.type === "current_state" || d.type === "sync_state") && d.status === "ended")) {

              setAutoBroadcast(false);

              setAutoModeState("finished");

              setPhase("ended");

            }

            if (d.type === "lobby_update") {

              applyParticipants(d.participants || []);

            }

            if (d.type === "participant_join" && d.participant) {

              setParticipants((prev) => {

                const next = upsertParticipant(prev, d.participant);

                prevParticipantsRef.current = next;

                setNewParticipantIds(new Set([d.participant.id ?? d.participant.username]));

                setTimeout(() => setNewParticipantIds(new Set()), 600);

                return next;

              });

            }

            if (d.type === "participant_leave") {

              setParticipants((prev) => {

                const next = removeParticipant(prev, d.username);

                prevParticipantsRef.current = next;

                return next;

              });

            }

if (d.type === "avatar_update") {

  console.log("AVATAR UPDATE RECEIVED:", JSON.stringify(d));

  setParticipants((prev) => {

    const next = updateParticipantAvatar(prev, d.username, d.avatar_id, d.avatar_url ?? d.avatar ?? null);

    prevParticipantsRef.current = next;

    setUpdatedParticipantIds(new Set([d.username]));

    setTimeout(() => setUpdatedParticipantIds(new Set()), 700);

    return next;

  });

}



if (d.type === "avatar_image_url") {

  setParticipants((prev) => {

    const next = updateParticipantAvatarUrl(prev, d.username, d.image_url);

    prevParticipantsRef.current = next;

    setUpdatedParticipantIds(new Set([d.username]));

    setTimeout(() => setUpdatedParticipantIds(new Set()), 700);

    return next;

  });

}

            if (d.type === "question_image_update" && d.question_id) {
              applyQuestionImageLocally(d.question_id, d.image);
            }

            if (d.type === "score_update") {

              setParticipants((prev) => {

                const next = updateParticipantScore(prev, d);

                prevParticipantsRef.current = next;

                return next;

              });

            }

            if (d.type === "reaction" || d.type === "user_reaction") {

              const emoji = d.emoji || "";

              const username = d.username || d.user || "Someone";

              pushReactionRef.current(emoji, username);

            }

          } catch (err) {

            console.error("WS MESSAGE ERROR:", err);

          }

        };

        ws.onclose = () => {

          setWsConnected(false);

          console.warn("WS CLOSED: host quiz socket");

          if (!cancelled) reconnectTimeoutRef.current = setTimeout(connect, 2000);

        };

        ws.onerror = (err) => console.error("WS ERROR: host quiz socket", err);

      };



      connect();

      return () => {

        cancelled = true;

        clearTimeout(reconnectTimeoutRef.current);

        ws?.close();

      };

    }, [sessionCode, sessionReady, applyParticipants, applyQuestionImageLocally]);

    useEffect(() => {
      if (phase !== "starting" || !gameStartInfo) return undefined;
      const deadlines = computeCountdownDeadlines(gameStartInfo);
      if (!deadlines) return undefined;

      let requestedFallback = false;
      let fallbackTimer = null;

      const updateBeat = () => {
        const next = getCountdownPhaseState(deadlines, Date.now());
        setHostCountdownBeat(next.beat);
        if (next.isFinished && !requestedFallback) {
          requestedFallback = true;
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            send({ action: "get_state", username: "Host" });
          }
          fallbackTimer = setTimeout(() => {
            if (phaseRef.current === "starting") {
              axios
                .get(apiUrl(`api/session/${sessionCode}/`), {
                  headers: { Authorization: `Token ${token}` },
                })
                .then((r) => {
                  if (r.data?.state === "question" && wsRef.current?.readyState === WebSocket.OPEN) {
                    send({ action: "get_state", username: "Host" });
                  }
                })
                .catch(() => {});
            }
          }, 400);
        }
      };
      updateBeat();
      const iv = setInterval(updateBeat, 80);
      return () => {
        clearInterval(iv);
        if (fallbackTimer) clearTimeout(fallbackTimer);
      };
    }, [phase, gameStartInfo, sessionCode, token]);



    // Timer

    useEffect(() => {

      clearInterval(timerRef.current);

      if (phase !== "question" || timeLeft <= 0) return;

      timerRef.current = setInterval(() => {

        timeLeftRef.current -= 1;

        setTimeLeft(timeLeftRef.current);

        if (timeLeftRef.current <= 0) clearInterval(timerRef.current);

      }, 1000);

      return () => clearInterval(timerRef.current);

    }, [phase, currentQ]);



    const send = (p) => {

    if (wsRef.current?.readyState === WebSocket.OPEN) {

      wsRef.current.send(JSON.stringify(p));

      console.log("WS SENT:", p);

      return true;

    } else {

      console.warn("WS NOT OPEN, blocked send:", p);

      return false;

    }

  };



    const waitForSocket = useCallback((timeoutMs = 15000) => {

      const startedAt = Date.now();

      return new Promise((resolve, reject) => {

        const check = () => {

          if (wsRef.current?.readyState === WebSocket.OPEN) {

            setWsConnected(true);

            resolve(wsRef.current);

            return;

          }

          if (Date.now() - startedAt >= timeoutMs) {

            reject(new Error("WebSocket connection timed out"));

            return;

          }

          setTimeout(check, 150);

        };

        check();

      });

    }, []);



    const clearAutoTimers = useCallback(() => {

      clearTimeout(autoRevealTimeoutRef.current);

      clearTimeout(autoLeaderboardTimeoutRef.current);

      autoRevealTimeoutRef.current = null;

      autoLeaderboardTimeoutRef.current = null;

    }, []);



    const stopAutoBroadcast = useCallback((nextState = "idle") => {

      autoRunIdRef.current += 1;

      autoBroadcastRef.current = false;

      setAutoBroadcast(false);

      setAutoModeState(nextState);

      clearAutoTimers();

    }, [clearAutoTimers]);



    const broadcast = async (index, { auto = false } = {}) => {

      const rawQ = allQsRef.current[index];

      if (!rawQ) return false;

      const q = { ...rawQ, image: normalizeQuestionImageForSave(rawQ.image) };

      const t = q.timer_seconds || 20;

      try {

        await waitForSocket();

      } catch (err) {

        console.error("WS broadcast blocked until reconnect failed:", err);

        if (auto) setAutoModeState("reconnecting");

        return false;

      }

      clearInterval(timerRef.current);

      timeLeftRef.current = t;

      setCurrentQ(q);

      setQIndex(index);

      setPhase("question");

      setTimeLeft(t);

      setCounts({});

      setAutoModeState(auto ? "question" : "idle");

      try {
        const bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || "")}`);
        bc.postMessage({
          type: "question",
          action: "broadcast_question",
          question: q,
          expires_in: t,
          question_index: index,
          total_questions: allQsRef.current?.length || 0,
        });
        bc.close();
      } catch {}

      return send({ action: "broadcast_question", question: q, expires_in: t });

    };



    const startQuiz = async () => {
      if (startingRef.current || startingGame) return;
      startingRef.current = true;
      setStartingGame(true);

      try {
        await axios.post(
          apiUrl(`api/session/${sessionCode}/start/`),
          {},
          {
            headers: { Authorization: `Token ${token}` },
          }
        );

        setGameStartInfo(null);
        setCurrentQ(null);
        setQIndex(0);
        setCounts({});
        setTimeLeft(0);
        timeLeftRef.current = 0;
        setAutoModeState("idle");
        setPhase("hold");
        phaseRef.current = "hold";
        startingRef.current = false;
        setStartingGame(false);

        try {
          const bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || "")}`);
          bc.postMessage({ type: "quiz_started", action: "start_quiz" });
          bc.close();
        } catch {}

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          send({ action: "start_quiz" });
        }
      } catch (e) {
        if (e.response?.status === 409) {
          if (e.response?.data?.game_start) {
            setGameStartInfo(e.response.data.game_start);
            setPhase("starting");
          } else if (e.response?.data?.state === "waiting") {
            setPhase("hold");
            startingRef.current = false;
            setStartingGame(false);
          } else {
            startingRef.current = false;
            setStartingGame(false);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              send({ action: "get_state", username: "Host" });
            }
          }
          return;
        }
        startingRef.current = false;
        setStartingGame(false);
        console.error("Failed to start quiz:", e);
      }
    };



    const startCountdownBroadcast = async () => {
      if (startingRef.current || startingGame) return;
      startingRef.current = true;
      setStartingGame(true);

      try {
        const resp = await axios.post(
          apiUrl(`api/session/${sessionCode}/broadcast/`),
          {},
          {
            headers: { Authorization: `Token ${token}` },
          }
        );

        const gs = resp.data?.game_start || null;
        setGameStartInfo(gs);
        setCurrentQ(null);
        setQIndex(0);
        setCounts({});
        setTimeLeft(0);
        timeLeftRef.current = 0;
        setAutoModeState("idle");
        setPhase("starting");
        phaseRef.current = "starting";

        try {
          if (gs) {
            const bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || "")}`);
            bc.postMessage(gs);
            bc.close();
          }
        } catch {}

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          send({ action: "start_countdown" });
        }
      } catch (e) {
        if (e.response?.status === 409) {
          if (e.response?.data?.game_start) {
            setGameStartInfo(e.response.data.game_start);
            setPhase("starting");
          } else {
            startingRef.current = false;
            setStartingGame(false);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              send({ action: "get_state", username: "Host" });
            }
          }
          return;
        }
        startingRef.current = false;
        setStartingGame(false);
        console.error("Failed to start broadcast countdown:", e);
      }
    };

    const nextQuestion = async () => {

      if (autoBroadcastRef.current) return;

      try {

        await axios.post(apiUrl(`api/session/${sessionCode}/next-question/`), {}, { headers: { Authorization: `Token ${token}` } });

      } catch {}

      send({ action: "next_question" });

      const next = qIndex + 1;

      if (next < allQsRef.current.length) { broadcast(next); } else { endSession(); }

    };



    const endSession = async () => {

      clearInterval(timerRef.current);

      stopAutoBroadcast("finished");

      send({ action: "end_session" });
      send({ action: "end_quiz" });

      try {
        const bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || "")}`);
        bc.postMessage({ type: "session_ended", action: "end_session" });
        bc.postMessage({ type: "quiz_ended", action: "end_quiz" });
        bc.close();
      } catch {}

      const normCode = String(sessionCode || "").trim().toUpperCase();
      localStorage.setItem("session_ended_code", String(sessionCode || "").trim());
      localStorage.setItem(`session_ended_${normCode}`, "true");
      sessionStorage.setItem(`session_ended_${normCode}`, "true");
      localStorage.setItem(`active_ended_${sessionCode}`, "true");

      window.dispatchEvent(new Event("session:ended"));

      setPhase("ended");

      try {

        await axios.post(apiUrl(`api/session/${sessionCode}/end-session/`), {}, { headers: { Authorization: `Token ${token}` } });

      } catch {}

    };



    const pauseQuestion = () => {

      if (autoBroadcastRef.current) return;

      clearInterval(timerRef.current);

      setPhase("paused");

      send({ action: "pause_question" });

    };



    const resumeQuestion = () => {

      if (autoBroadcastRef.current) return;

      setPhase("question");

    };



    const ensureQuizStartedForAuto = async () => {

      if (!["lobby", "hold"].includes(phaseRef.current)) return true;

      try {

        if (phaseRef.current === "lobby") {
          await axios.post(
            apiUrl(`api/session/${sessionCode}/start/`),
            {},
            { headers: { Authorization: `Token ${token}` } }
          );
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            send({ action: "start_quiz" });
          }
        }

        const resp = await axios.post(
          apiUrl(`api/session/${sessionCode}/broadcast/`),
          {},
          { headers: { Authorization: `Token ${token}` } }
        );

        const gs = resp.data?.game_start || null;
        if (gs) {
          setGameStartInfo(gs);
          setPhase("starting");
          phaseRef.current = "starting";
          startingRef.current = true;
          setStartingGame(true);
        }

        await waitForSocket();

        send({ action: "start_countdown" });

        return true;

      } catch (err) {

        console.error("AUTO BROADCAST start failed:", err);

        alert(err.response?.data?.error || "Failed to start auto broadcast");

        return false;

      }

    };



    const finishAutoBroadcast = async () => {

      stopAutoBroadcast("finished");

      await endSession();

    };



    const broadcastNextAutoQuestion = async (nextIndex) => {

      if (!autoBroadcastRef.current) return;

      if (nextIndex >= allQsRef.current.length) {

        await finishAutoBroadcast();

        return;

      }

      setAutoModeState("question");

      const ok = await broadcast(nextIndex, { auto: true });

      if (!ok) {

        setAutoModeState("reconnecting");

        try {

          await waitForSocket();

          if (autoBroadcastRef.current) await broadcast(nextIndex, { auto: true });

        } catch (err) {

          console.error("AUTO BROADCAST reconnect failed:", err);

          stopAutoBroadcast("idle");

        }

      }

    };



    const handleAutoQuestionClosed = (data) => {

      if (!autoBroadcastRef.current) return;

      const runId = autoRunIdRef.current;

      clearAutoTimers();

      clearInterval(timerRef.current);

      timeLeftRef.current = 0;

      setTimeLeft(0);

      setCounts(data.counts || {});

      setAutoModeState("reveal");

      setPhase("reveal");

      send({ action: "reveal_answer" });

      autoRevealTimeoutRef.current = setTimeout(() => {

        if (!autoBroadcastRef.current || runId !== autoRunIdRef.current) return;

        setAutoModeState("leaderboard");

        setPhase("leaderboard");

        send({ action: "show_leaderboard" });

        autoLeaderboardTimeoutRef.current = setTimeout(() => {

          if (!autoBroadcastRef.current || runId !== autoRunIdRef.current) return;

          send({ action: "next_question" });

          broadcastNextAutoQuestion(qIndexRef.current + 1);

        }, 3000);

      }, 2500);

    };



    useEffect(() => {

      autoQuestionClosedRef.current = handleAutoQuestionClosed;

    });



    useEffect(() => {

      return () => {

        clearInterval(timerRef.current);

        clearAutoTimers();

        clearTimeout(reconnectTimeoutRef.current);

      };

    }, [clearAutoTimers]);



    const startAutoBroadcast = async () => {

      if (autoBroadcastRef.current || !allQsRef.current.length) return;

      autoRunIdRef.current += 1;

      clearAutoTimers();

      const started = await ensureQuizStartedForAuto();

      if (!started) return;

      autoBroadcastRef.current = true;

      setAutoBroadcast(true);

      setAutoModeState("question");

      // If a question is already live, let the existing question_closed event drive the flow.

      // Only broadcast a new question when idle (lobby/hold) or between questions.

      if (phaseRef.current === "question" || phaseRef.current === "starting") return;

      const startIndex = ["reveal", "leaderboard"].includes(phaseRef.current) ? qIndexRef.current + 1 : qIndexRef.current;

      await broadcastNextAutoQuestion(startIndex);

    };





    const totalJoined = participants.length;

    const submitted = participants.filter((p) => p.submitted || p.score > 0).length;

    const sorted = useMemo(() => [...participants].sort((a, b) => (b.score || 0) - (a.score || 0)), [participants]);

    const quizStateLabel = phase === "starting"

      ? "Starting..."

      : phase === "question"

      ? "Question Live"

      : phase === "reveal"

        ? "Answer Reveal"

        : phase === "leaderboard"

          ? "Leaderboard"

          : phase === "ended"

            ? "Quiz Finished"

            : phase === "hold"

              ? "Ready"

              : "Lobby";



    if (loading && !session) {

      return (

        <div className={`${isInsideAdminLayout ? "flex-1" : "min-h-screen"} bg-[#F7FAFC] flex`}>

          {!isInsideAdminLayout && <AdminSidebar />}

          <div className="flex-1 ml-0 min-w-0 flex items-center justify-center p-4">

            <VideoLoader title="Loading session..." subtitle="Syncing host console" fullScreen={false} />

          </div>

        </div>

      );

    }



    return (

      <div className={`${isInsideAdminLayout ? "flex-1" : "min-h-screen"} bg-[#F7FAFC] flex`}>

        {!isInsideAdminLayout && <AdminSidebar />}

        <div className="flex-1 ml-0 min-w-0 flex flex-col">

        {showAddModal && (

          <AddQuestionModal

            sessionCode={sessionCode}

            token={token}

            onClose={() => setShowAddModal(false)}

            onAdded={() => {

              axios.get(apiUrl(`api/session/${sessionCode}/`), { headers: { Authorization: `Token ${token}` } })

                .then((r) => {

                  const qs = (r.data.quiz_sets || []).flatMap((sq) => sq.quiz_set?.questions || []);

                  setAllQs(qs);

                  allQsRef.current = qs;

                  localStorage.setItem(`session_cache_${sessionCode}`, JSON.stringify(r.data));

                }).catch(() => {});

            }}

            defTimer={20}

          />

        )}

        <ReactionToast reactions={reactions} />



        {/* Remove participant confirmation */}

        {confirmRemove && (

          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)" }}>

            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xs p-5 animate-[modalPop_0.2s_cubic-bezier(0.34,1.56,0.64,1)_both]">

              <div className="flex items-center justify-center w-11 h-11 rounded-full bg-red-50 border border-red-100 mx-auto mb-3 overflow-hidden">

                <img src={getAvatarSrc(confirmRemove)} alt={confirmRemove.username} className="w-full h-full object-cover rounded-full" />

              </div>

              <h3 className="text-sm font-black text-gray-800 text-center mb-1">Remove Player?</h3>

              <p className="text-xs text-gray-500 text-center mb-4">

                <span className="font-bold text-gray-700">{confirmRemove.username}</span> will be kicked from the session.

              </p>

              <div className="flex gap-2">

                <button

                  onClick={() => setConfirmRemove(null)}

                  className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors"

                >

                  Cancel

                </button>

                <button

                  onClick={() => { doRemoveParticipant(confirmRemove); setConfirmRemove(null); }}

                  className="flex-1 py-2 rounded-xl bg-[#DC2626] hover:bg-[#DC2626] text-white text-xs font-bold transition-colors"

                >

                  Remove

                </button>

              </div>

            </div>

            <style>{`@keyframes modalPop{0%{opacity:0;transform:scale(0.94) translateY(10px)}100%{opacity:1;transform:scale(1) translateY(0)}}`}</style>

          </div>

        )}



        <main className="flex-1 overflow-auto p-3 md:p-4">

          {/* Top Page Intro & Live Room Status */}

          <AdminPageHeader

            icon={<PlayArrowIcon sx={{ fontSize: 18 }} />}

            title="Live Quiz Console"

            subtitle={`Room ${sessionCode} · Real-time broadcast controls & live standings`}

            className="mb-3"

          >

            <a

              href={`/audience/${sessionCode}`}

              target="_blank"

              rel="noopener noreferrer"

              className="text-[10px] font-bold text-[#0194B4] bg-[#E6F7FA] border border-[#0194B4] px-2 py-1 rounded-lg tracking-widest hidden sm:flex items-center gap-1 hover:bg-[#fffbc2] transition-colors"

              title="Open Audience Display"

            >

              {sessionCode}

              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>

            </a>

            {autoBroadcast && (

              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-cyan-200 bg-cyan-50 text-[10px] font-bold uppercase text-cyan-700">

                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />

                <span className="sm:hidden">Auto</span><span className="hidden sm:inline">Auto Mode Active</span>

              </div>

            )}

            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold uppercase ${phase === "ended" ? "bg-gray-50 border-gray-200 text-gray-500" : "bg-green-50 border-green-200 text-green-700"}`}>

              <span className={`w-1.5 h-1.5 rounded-full ${phase === "ended" ? "bg-gray-400" : "bg-green-500 animate-pulse"}`} />

              {quizStateLabel}

            </div>

          </AdminPageHeader>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4 h-full">



            {/* LEFT */}

            <div className="lg:col-span-2 flex flex-col gap-3">



              <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 shadow-sm">

                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">

                  <div className="min-w-0">

                    <h2 className="text-sm font-bold text-gray-800 truncate">

                      {session?.quiz_sets?.[0]?.quiz_set?.title || `Session ${sessionCode}`}

                    </h2>

                    <p className="text-xs text-gray-400">{allQs.length} questions · {totalJoined} players</p>

                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">

                 

                    {phase === "question" && (

                      <span className="text-[10px] bg-[#fffbc2] text-[#01738D] font-bold px-2.5 py-1 rounded-full">

                        Q{qIndex + 1} / {allQs.length}

                      </span>

                    )}

                   

                    {allQs.length > 0 && (

                      <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">

                        <div

                          className="h-1.5 bg-[#0194B4] rounded-full transition-all duration-700"

                          style={{ width: `${((["question", "reveal", "leaderboard"].includes(phase) ? qIndex + 1 : phase === "ended" ? allQs.length : 0) / allQs.length) * 100}%` }}

                        />

                      </div>

                    )}

                  </div>

                </div>

              </div>



              {/* ── QUESTION phase ── */}

              {phase === "question" && currentQ ? (

                <div className="bg-white border border-[#0194B4] rounded-2xl p-4 shadow-sm">

                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-3">

                    <div>

                      <span className="text-[10px] font-bold text-[#0194B4] bg-[#E6F7FA] px-2.5 py-1 rounded-full uppercase tracking-wide">Question {qIndex + 1}</span>

                      <p className="text-sm font-semibold text-gray-800 mt-2 leading-snug">{currentQ.text}</p>

                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">

  <button

    onClick={autoBroadcast ? () => stopAutoBroadcast("idle") : startAutoBroadcast}

    disabled={!allQs.length}

    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition-colors shadow-sm ${

      autoBroadcast

        ? "bg-[#DC2626] hover:bg-[#DC2626] text-white"

        : "bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-300 text-white"

    }`}

  >

    {autoBroadcast

      ? <><StopIcon sx={{ fontSize: 13 }} /> Stop Auto</>

      : <><PlayArrowIcon sx={{ fontSize: 13 }} /> Auto</>}

  </button>

  <TimerRing timeLeft={timeLeft} total={currentQ.timer_seconds || 20} />

</div>



                  </div>

                  <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/75 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          data-testid="host-live-question-image"
                          src={resolveQuestionImageSrc(currentQ.image)}
                          alt="Question visual"
                          onError={(e) => {
                            const fallback = getDefaultQuestionImageSrc();
                            if (e.currentTarget.src !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                          className="h-14 w-24 rounded-lg border border-slate-200 bg-white object-cover flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-700">
                            {isDefaultQuestionImage(currentQ.image) ? "Default Question Image" : "Custom Question Image"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {liveImageSaving ? "Updating Audience Display..." : "Shown live on Audience Display & Players"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <input
                          ref={liveImageInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              const dataUrl = await readQuestionImageFile(file);
                              await updateLiveQuestionImage(currentQ, dataUrl);
                            } catch (err) {
                              console.error(err);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={liveImageSaving}
                          onClick={() => liveImageInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg border border-[#0194B4] bg-white hover:bg-[#E6F7FA] text-[#01738D] text-[10.5px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isDefaultQuestionImage(currentQ.image) ? "Upload Image" : "Change Image"}
                        </button>
                        {!isDefaultQuestionImage(currentQ.image) && (
                          <button
                            type="button"
                            disabled={liveImageSaving}
                            onClick={() => updateLiveQuestionImage(currentQ, DEFAULT_QUESTION_IMAGE_PATH)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-[10.5px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Use Default
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                    {(currentQ.choices || []).map((c, i) => {

                      const cnt = counts[c.id] || 0;

                      const total = Object.values(counts).reduce((a, b) => a + b, 0);

                      const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;

                      return (

                        <div key={c.id} className={`rounded-xl p-3 text-white relative overflow-hidden ${COLORS[i % 4]}`}>

                          <div className={`absolute inset-y-0 left-0 ${BAR_COLORS[i % 4]} opacity-40 transition-all duration-700`} style={{ width: `${pct}%` }} />

                          <div className="relative flex justify-between items-start gap-2">

                            <span className="text-xs font-semibold leading-tight">{c.text}</span>

                            <div className="flex flex-col items-end flex-shrink-0">

                              <span className="text-[10px] font-black bg-white/25 px-1.5 py-0.5 rounded-full">{cnt}</span>

                              {total > 0 && <span className="text-[9px] text-white/70 mt-0.5">{pct}%</span>}

                            </div>

                          </div>

                          {c.is_correct && <span className="absolute bottom-1.5 left-2 text-[10px] text-white/80 font-bold">Correct</span>}

                        </div>

                      );

                    })}

                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-gray-100">

                    <p className="text-[10px] text-gray-400">{Object.values(counts).reduce((a, b) => a + b, 0)} responses</p>

                    <div className="flex gap-2 flex-wrap justify-end">

                      <AddQuestionBtn onClick={() => setShowAddModal(true)} disabled={autoBroadcast} />

                      <button onClick={nextQuestion} disabled={autoBroadcast} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F4BE38] text-[#172B3A] hover:bg-[#0194B4] disabled:bg-gray-300 rounded-lg font-bold text-xs transition-colors shadow-sm">

                        <SkipNextIcon sx={{ fontSize: 14 }} />

                        {qIndex + 1 < allQs.length ? "Next" : "End Session"}

                      </button>

                      <button onClick={endSession} className="flex items-center gap-1 px-2.5 py-1.5 bg-[#DC2626] hover:bg-[#DC2626] text-white rounded-lg font-bold text-xs transition-colors shadow-sm">

                        <StopIcon sx={{ fontSize: 12 }} /> End

                      </button>

                    </div>

                  </div>

                </div>



              ) : (phase === "reveal" || phase === "leaderboard") && currentQ ? (

                <div className="bg-white border border-cyan-200 rounded-2xl p-4 shadow-sm">

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">

                    <div>

                      <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 px-2.5 py-1 rounded-full uppercase tracking-wide">

                        {phase === "reveal" ? "Answer Reveal" : "Leaderboard"} · Question {qIndex + 1}

                      </span>

                      <p className="text-sm font-semibold text-gray-800 mt-2 leading-snug">{currentQ.text}</p>

                    </div>

                    {autoBroadcast && (

                      <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 border border-cyan-100 px-2.5 py-1 rounded-full uppercase">

                        Auto: {autoModeState}

                      </span>

                    )}

                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                    {(currentQ.choices || []).map((c, i) => {

                      const cnt = counts[c.id] || 0;

                      const total = Object.values(counts).reduce((a, b) => a + b, 0);

                      const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;

                      return (

                        <div key={c.id} className={`rounded-xl p-3 text-white relative overflow-hidden ${c.is_correct && phase === "reveal" ? "bg-green-500" : "bg-[#F4BE38]"}`}>

                          <div className={`absolute inset-y-0 left-0 ${c.is_correct && phase === "reveal" ? "bg-green-300" : "bg-yellow-400"} opacity-40`} style={{ width: `${pct}%` }} />

                          <div className="relative flex justify-between items-start gap-2">

                            <span className="text-xs font-semibold leading-tight">{c.text}</span>

                            <span className="text-[10px] font-black bg-white/25 px-1.5 py-0.5 rounded-full">{cnt}</span>

                          </div>

                          {c.is_correct && phase === "reveal" && <span className="relative block mt-2 text-[10px] text-white font-bold">Correct Answer</span>}

                        </div>

                      );

                    })}

                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-cyan-100">

                    <p className="text-[10px] text-gray-400">{autoBroadcast ? "Auto flow will continue automatically." : "Manual controls are available when auto mode is off."}</p>

                    <button onClick={endSession} className="flex items-center gap-1 px-2.5 py-1.5 bg-[#DC2626] hover:bg-[#DC2626] text-white rounded-lg font-bold text-xs transition-colors shadow-sm">

                      <StopIcon sx={{ fontSize: 12 }} /> End

                    </button>

                  </div>

                </div>



              ) : phase === "paused" ? (

                <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-sm">

                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-3">

                    <div>

                      <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full uppercase tracking-wide">Paused — Question {qIndex + 1}</span>

                      <p className="text-sm font-semibold text-gray-800 mt-2 leading-snug">{currentQ?.text}</p>

                    </div>

                    <div className="text-2xl font-black tabular-nums text-amber-500 w-14 text-center">{timeLeft}s</div>

                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 opacity-60 pointer-events-none">

                    {(currentQ?.choices || []).map((c, i) => {

                      const cnt = counts[c.id] || 0;

                      const total = Object.values(counts).reduce((a, b) => a + b, 0);

                      const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;

                      return (

                        <div key={c.id} className={`rounded-xl p-3 text-white relative overflow-hidden ${COLORS[i % 4]}`}>

                          <div className={`absolute inset-y-0 left-0 ${BAR_COLORS[i % 4]} opacity-40`} style={{ width: `${pct}%` }} />

                          <div className="relative flex justify-between items-start gap-2">

                            <span className="text-xs font-semibold leading-tight">{c.text}</span>

                            <span className="text-[10px] font-black bg-white/25 px-1.5 py-0.5 rounded-full">{cnt}</span>

                          </div>

                        </div>

                      );

                    })}

                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-amber-100">

                    <div className="flex gap-2">

                      <AddQuestionBtn onClick={() => setShowAddModal(true)} />

                   

                    </div>

                    <div className="flex gap-2">

                      <button onClick={resumeQuestion} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold text-xs transition-colors shadow-sm">

                        <PlayArrowRoundedIcon sx={{ fontSize: 14 }} /> Resume

                      </button>

                      <button onClick={nextQuestion} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F4BE38] text-[#172B3A] hover:bg-[#0194B4] rounded-lg font-bold text-xs transition-colors shadow-sm">

                        <SkipNextIcon sx={{ fontSize: 14 }} />

                        {qIndex + 1 < allQs.length ? "Next" : "End Session"}

                      </button>

                      <button onClick={endSession} className="flex items-center gap-1 px-2.5 py-1.5 bg-[#DC2626] hover:bg-[#DC2626] text-white rounded-lg font-bold text-xs transition-colors shadow-sm">

                        <StopIcon sx={{ fontSize: 12 }} /> End

                      </button>

                    </div>

                  </div>

                </div>



              ) : phase === "starting" ? (
                <div
                  data-testid="host-starting-banner"
                  className="rounded-3xl shadow-sm flex flex-col overflow-hidden border"
                  style={{ background: "#0194B4", borderColor: "#01738D", color: "#FFFFFF" }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-white/15 border border-white/30 text-white mb-1.5">
                        Game Started • Synchronized Countdown
                      </span>
                      <h3 className="text-lg font-black text-white m-0 truncate" style={{ color: "#FFFFFF" }}>
                        {gameStartInfo?.topic || session?.current_quiz_set?.title || "Starting Quiz"}
                      </h3>
                      <p className="text-xs mt-1 mb-0" style={{ color: "rgba(255,255,255,0.9)" }}>
                        All connected players are viewing the topic countdown and will automatically receive Question 1.
                      </p>
                    </div>
                    <div className="flex-shrink-0 flex items-center justify-center w-20 h-20 rounded-2xl border-2 border-[#F4BE38] bg-[#07566B]/60 shadow-inner overflow-hidden">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={String(hostCountdownBeat)}
                          data-testid="host-countdown-beat"
                          initial={{ opacity: 0, scale: 0.72, y: 6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 1.15, y: -6, transition: { duration: 0.16, ease: "easeIn" } }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          className="text-3xl font-black text-[#F4BE38]"
                        >
                          {hostCountdownBeat}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              ) : phase === "hold" ? (

                <div data-testid="host-hold-panel" className="rounded-3xl shadow-sm flex flex-col overflow-hidden border"

                  style={{ background: "#0194B4", borderColor: "#01738D" }}>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-white/10">

                    <div className="flex items-center gap-3 min-w-0">

                      <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center flex-shrink-0">

                        <QuizIcon sx={{ fontSize: 20 }} className="text-cyan-300" />

                      </div>

                      <div>

                        <h3 className="text-base sm:text-lg font-black tracking-wide" style={{ color: "#FFFFFF" }}>Question 1 on Hold</h3>

                        <p className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.9)" }}>Players are waiting for the first broadcast</p>

                      </div>

                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">

  <button
    type="button"
    data-testid="host-broadcast-btn"
    onClick={startCountdownBroadcast}
    disabled={startingGame || !allQs.length || autoBroadcast}
    style={{ backgroundColor: "#F4BE38", color: "#0F172A" }}
    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl font-extrabold text-xs border border-[#0F172A]/20 shadow-md hover:brightness-95 active:scale-95 transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer">
    <Radio size={15} /> {startingGame ? "Starting..." : "Broadcast"}
  </button>

  <button

    onClick={autoBroadcast ? () => stopAutoBroadcast("idle") : startAutoBroadcast}

    disabled={!allQs.length}

    className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 whitespace-nowrap ${

      autoBroadcast

        ? "bg-[#DC2626] hover:bg-[#DC2626] text-white"

        : "bg-violet-600 hover:bg-violet-500 disabled:bg-gray-500 text-white"

    }`}>

    {autoBroadcast

      ? <><StopIcon sx={{ fontSize: 16 }} /> Stop Auto</>

      : <><PlayArrowIcon sx={{ fontSize: 16 }} /> Auto Broadcast</>}

  </button>

</div>

                  </div>

                  <div className="p-5 min-h-[180px] flex items-center justify-center">

                    <div className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3"

                      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.08)" }}>

                      {[0, 1, 2].map((i) => (

                        <div key={i} className="w-2 h-2 rounded-full bg-yellow-300 animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />

                      ))}

                      <span className="text-xs sm:text-sm font-semibold text-center" style={{ color: "#FFFFFF" }}>Ready to broadcast Question 1...</span>

                    </div>

                  </div>

                </div>



              ) : phase === "lobby" ? (

                <div className="rounded-3xl shadow-sm flex flex-col overflow-hidden border"

                  style={{ background: "#0194B4", borderColor: "#01738D" }}>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b border-white/10">

                    <div className="flex items-center gap-3 min-w-0">

                      <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center flex-shrink-0">

                        <PeopleIcon sx={{ fontSize: 20 }} className="text-cyan-300" />

                      </div>

                      <div>

                        <h3 className="text-base sm:text-lg font-black tracking-wide" style={{ color: "#FFFFFF" }}>Players Joined!</h3>

                        <p className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.9)" }}>{totalJoined} player{totalJoined !== 1 ? "s" : ""} joined</p>

                      </div>

                    </div>

                    <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">

                      {allQs.length === 0 && <p className="text-red-200 text-xs w-full sm:w-auto">No questions found.</p>}

                      <button
                        type="button"
                        data-testid="host-start-game-btn"
                        onClick={startQuiz}
                        disabled={startingGame || !allQs.length || autoBroadcast || totalJoined === 0}

                        style={{ backgroundColor: "#F4BE38", color: "#0F172A" }}

                        className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl font-extrabold text-xs border border-[#0F172A]/20 shadow-md hover:brightness-95 active:scale-95 transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer">

                        <PlayArrowIcon sx={{ fontSize: 16, color: "#0F172A" }} /> {startingGame ? "Starting Game..." : "Start Game"}

                      </button>

                      <button onClick={endSession}

                        className="btn-base btn-danger flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl text-xs whitespace-nowrap">

                        <StopIcon sx={{ fontSize: 16 }} /> End Session

                      </button>

                    </div>

                  </div>

                  <div className="p-5 min-h-[180px] flex-1">

                    {totalJoined === 0 ? (

                      <div className="flex flex-col items-center justify-center h-40 gap-3">

                        <div className="flex gap-2">

                          {[0, 1, 2].map((i) => (

                            <div key={i} className="w-12 h-12 rounded-full bg-white/10 border border-white/20 animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />

                          ))}

                        </div>

                        <p className="text-sm font-medium" style={{ color: "rgba(255,255,255,0.9)" }}>Waiting for players to join...</p>

                      </div>

                    ) : (

                      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))" }}>

                        {participants.map((p) => {

                          const key = p.id ?? p.username;

                          return (

                            <ParticipantBubble key={key} participant={p} isNew={newParticipantIds.has(key)} isUpdated={updatedParticipantIds.has(key)} onRemove={removeParticipantFromSession} />

                          );

                        })}

                      </div>

                    )}

                  </div>

                  <div className="px-5 pb-5">

                    <div className="flex items-center justify-center gap-2 rounded-2xl px-4 py-3"

                      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.08)" }}>

                      {[0, 1, 2].map((i) => (

                        <div key={i} className="w-2 h-2 rounded-full bg-yellow-300 animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />

                      ))}

                      <span className="text-xs sm:text-sm font-semibold text-center" style={{ color: "#FFFFFF" }}>Host will start the quiz soon...</span>

                    </div>

                  </div>

                </div>



              ) : (

                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center gap-3">

                  <div className="w-16 h-16 rounded-full bg-[#0194B4] flex items-center justify-center shadow-md">

                    <CheckCircleOutlineIcon sx={{ fontSize: 34 }} className="text-white" />

                  </div>

                  <div className="text-center">

                    <h3 className="text-sm font-black text-gray-800">Session Ended</h3>

                    <p className="text-xs text-gray-400 mt-0.5">All questions completed.</p>

                  </div>

                  <div className="flex items-center gap-3 w-full px-2">

                    <div className="flex-1 bg-[#E6F7FA] rounded-xl p-2.5 text-center border border-[#E2E8F0]">

                      <div className="text-base font-black text-[#01738D]">{allQs.length}</div>

                      <div className="text-[10px] text-gray-400">Questions</div>

                    </div>

                    <div className="flex-1 bg-green-50 rounded-xl p-2.5 text-center border border-green-100">

                      <div className="text-base font-black text-green-600">{totalJoined}</div>

                      <div className="text-[10px] text-gray-400">Players</div>

                    </div>

                    <div className="flex-1 bg-violet-50 rounded-xl p-2.5 text-center border border-violet-100">

                      <div className="text-base font-black text-violet-600">{submitted}</div>

                      <div className="text-[10px] text-gray-400">Answered</div>

                    </div>

                  </div>

                  <button onClick={() => navigate("/admin")}

                    className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#F4BE38] hover:bg-[#0194B4] text-[#172B3A] border border-[#0194B4] rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95">

                    Back to Dashboard

                  </button>

                </div>

              )}



              <LiveLeaderboard sorted={sorted} />

            </div>

           



      {/* RIGHT */}

            <div className="flex flex-col gap-3">

              <div className="grid grid-cols-2 gap-2">

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 text-center shadow-sm">

                  <div className="text-lg font-black text-[#01738D]">{totalJoined}</div>

                  <div className="text-[10px] text-gray-400 font-medium">Joined</div>

                </div>

                <div className="bg-white border border-green-100 rounded-xl p-2.5 text-center shadow-sm">

                  <div className="text-lg font-black text-green-600">{submitted}</div>

                  <div className="text-[10px] text-gray-400 font-medium">Answered</div>

                </div>

              </div>



              {allQs.length > 0 && (

                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">

                  <div className="px-3 py-2.5 border-b border-gray-100 flex items-center gap-2">

                    <QuizIcon sx={{ fontSize: 14 }} className="text-[#ca8a04]" />

                    <span className="text-xs font-bold text-gray-700">Question Progress</span>

                    <span className="ml-auto text-[10px] font-bold text-gray-400">

                      {phase === "question" ? qIndex + 1 : phase === "ended" ? allQs.length : 0}/{allQs.length}

                    </span>

                  </div>

                  <div className="overflow-auto max-h-[220px] py-1">

                    {allQs.map((q, i) => {

                      const isDone = phase === "ended" || (phase === "question" && i < qIndex) || (phase === "paused" && i < qIndex);

                      const isCurrent = (phase === "question" || phase === "paused") && i === qIndex;

                      return (

                        <div key={q.id ?? i} className={`flex items-center gap-2.5 px-3 py-2 border-b border-gray-50 last:border-0 transition-colors ${isCurrent ? "bg-[#E6F7FA]" : isDone ? "bg-gray-50/60" : ""}`}>

                          <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[9px] font-black border transition-all ${isDone ? "bg-green-500 border-green-500 text-white" : isCurrent ? "bg-[#F4BE38] text-[#172B3A] border-[#0194B4] text-white animate-pulse" : "bg-white border-gray-200 text-gray-400"}`}>

                            {isDone ? "OK" : i + 1}

                          </div>

                          <p className={`text-[10px] truncate flex-1 leading-tight ${isCurrent ? "text-[#01738D] font-bold" : isDone ? "text-gray-400" : "text-gray-600"}`}>{q.text}</p>

                          {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-[#F4BE38] animate-pulse flex-shrink-0" />}

                        </div>

                      );

                    })}

                  </div>

                </div>

              )}



              {false && reactionLog.length > 0 && (

                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">

                  <div className="px-3 py-2.5 border-b border-gray-100 flex items-center gap-2">

                    <BarChartIcon sx={{ fontSize: 14 }} className="text-violet-500" />

                    <span className="text-xs font-bold text-gray-700">Reactions</span>

                    <span className="ml-auto text-[10px] text-gray-400 font-medium">{reactionLog.length}</span>

                  </div>

                  <div className="overflow-auto max-h-[140px] py-1">

                    {[...reactionLog].reverse().slice(0, 12).map((r) => (

                      <div key={r.id} className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-50 last:border-0">

                        <span className="text-base">{r.emoji}</span>

                        <span className="text-[10px] text-gray-600 font-medium truncate">{r.username}</span>

                      </div>

                    ))}

                  </div>

                </div>

              )}



              {true && (

                <div className="bg-[#0194B4] border border-[#01738D] rounded-2xl p-4 shadow-sm text-center">

                  <GroupsIcon sx={{ fontSize: 28 }} className="text-white/70 mb-1" />

                  <div className="text-2xl font-black text-white">{totalJoined}</div>

                  <div className="text-xs text-white/90 font-semibold">Players in session</div>

                  <div className="mt-3 h-1.5 bg-white/20 rounded-full overflow-hidden">

                    <div className="h-1.5 bg-white rounded-full transition-all duration-700"

                      style={{ width: totalJoined > 0 ? `${Math.min((submitted / totalJoined) * 100, 100)}%` : "0%" }} />

                  </div>

                  <div className="text-[10px] text-white/85 font-semibold mt-1">

                    {totalJoined > 0 ? Math.round((submitted / totalJoined) * 100) : 0}% responded

                  </div>

                </div>

              )}

            </div>

          </div>

        </main>

        </div>

      </div>

    );

  }



  export default React.memo(HostActiveQuiz);




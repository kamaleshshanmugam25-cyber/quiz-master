import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../config";
import { Page } from "./AdminPanel";
import { AnimatedCard, AnimatedSection } from "../components/MotionContainers";
import AiGenerateQuizModal from "../components/AiGenerateQuizModal";
import QuestionImageField from "../components/QuestionImageField";
import AdminPageHeader from "../components/AdminPageHeader";
import { Sparkles } from "lucide-react";
import {
  DEFAULT_QUESTION_IMAGE_PATH,
  normalizeQuestionImageForSave,
} from "../utils/questionImage";

// Material UI Icons
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import TimerIcon from "@mui/icons-material/Timer";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

const empty = (text = "", is_correct = false) => ({ text, is_correct });

export default function CreateQuiz() {
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [defTimer, setDefTimer] = useState(20);
  const [timerInput, setTimerInput] = useState(20);
  const [showAiModal, setShowAiModal] = useState(false);

  const handleAiGenerated = ({
    title: generatedTitle,
    topic: generatedTopic,
    questions: generatedQuestions,
    replace,
  }) => {
    setTitle((prev) => (prev.trim() ? prev : generatedTitle || `${generatedTopic} Quiz`));
    setQuestions((prev) =>
      replace ? generatedQuestions : [...prev, ...generatedQuestions]
    );
    setShowAiModal(false);
    showToast(
      `Generated ${generatedQuestions.length} ${generatedTopic} question${
        generatedQuestions.length === 1 ? "" : "s"
      }!`
    );
  };


  const showToast = (msg, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 4000);
  };

  const applyTimer = (customVal) => {
    const v = Math.max(5, Math.min(300, Number(customVal !== undefined ? customVal : timerInput) || 20));
    setDefTimer(v);
    setTimerInput(v);
    setQuestions((prev) => prev.map((q) => ({ ...q, timer_seconds: v })));
    showToast(`Timer set to ${v}s for all questions`);
  };

  const addQ = () =>
    setQuestions((p) => [
      ...p,
      {
        text: "",
        timer_seconds: defTimer,
        image: DEFAULT_QUESTION_IMAGE_PATH,
        choices: [empty("", true), empty("", false), empty("", false), empty("", false)],
      },
    ]);

  const updQ = (i, v) => setQuestions((p) => p.map((q, idx) => (idx === i ? v : q)));
  const delQ = (i) => setQuestions((p) => p.filter((_, idx) => idx !== i));
  const setCorrect = (qi, ci) =>
    updQ(qi, {
      ...questions[qi],
      choices: questions[qi].choices.map((c, idx) => ({ ...c, is_correct: idx === ci })),
    });
  const updChoice = (qi, ci, text) =>
    updQ(qi, {
      ...questions[qi],
      choices: questions[qi].choices.map((c, idx) => (idx === ci ? { ...c, text } : c)),
    });
  const addChoice = (qi) =>
    updQ(qi, { ...questions[qi], choices: [...questions[qi].choices, empty()] });
  const delChoice = (qi, ci) =>
    updQ(qi, { ...questions[qi], choices: questions[qi].choices.filter((_, idx) => idx !== ci) });

  const save = async () => {
    if (!title.trim()) {
      showToast("Enter a quiz title", false);
      return;
    }
    if (!questions.length) {
      showToast("Add at least one question", false);
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        showToast(`Q${i + 1}: Enter question text`, false);
        return;
      }
      if (q.choices.length < 2) {
        showToast(`Q${i + 1}: Need at least 2 options`, false);
        return;
      }
      if (q.choices.some((c) => !c.text.trim())) {
        showToast(`Q${i + 1}: Fill all option texts`, false);
        return;
      }
      if (!q.choices.some((c) => c.is_correct)) {
        showToast(`Q${i + 1}: Select correct answer`, false);
        return;
      }
    }
    const token = localStorage.getItem("authToken");
    if (!token) {
      navigate("/admin-login");
      return;
    }
    setSaving(true);
    try {
      const normalizedQuestions = questions.map((q) => ({
        text: q.text,
        timer_seconds: q.timer_seconds,
        image: normalizeQuestionImageForSave(q.image),
        choices: (q.choices || []).map((c) => ({
          text: c.text,
          is_correct: Boolean(c.is_correct),
        })),
      }));
      await axios.post(
        apiUrl("api/quizsets/"),
        { title: title.trim(), questions: normalizedQuestions },
        { headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" } }
      );
      showToast("Quiz set published successfully");
      setTitle("");
      setQuestions([]);
      setTimeout(() => navigate("/admin/library"), 1200);
    } catch (e) {
      if (e.response?.status === 401) {
        navigate("/admin-login");
        return;
      }
      showToast(e.response?.data?.error || "Save failed. Try again.", false);
    } finally {
      setSaving(false);
    }
  };

  const totalEstTime = questions.reduce((acc, q) => acc + (q.timer_seconds || defTimer), 0);

  return (
    <Page>


      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[300] px-5 py-3 rounded-2xl shadow-xl text-xs font-bold text-white flex items-center gap-2 animate-bounce ${
            toast.ok ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.ok ? <CheckCircleIcon sx={{ fontSize: 16 }} /> : <HelpOutlineIcon sx={{ fontSize: 16 }} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 overflow-auto p-4 md:p-6 space-y-6">
        {/* ─── Top Page Intro & Actions ─── */}
        <AdminPageHeader
          icon={<AutoAwesomeIcon sx={{ fontSize: 18 }} />}
          title="Create Quiz"
          subtitle="Build custom questions or generate sets with AI"
        />
        {/* Quiz Settings Bar */}
        <AnimatedSection delay={0.02} className="bg-white border border-[#E2E8F0] rounded-2xl p-4 md:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono">
              QUIZ SETTINGS
            </span>
            <span className="text-[11px] font-mono font-bold text-[#ca8a04]">
              Est. Duration: {Math.ceil(totalEstTime / 60)} min ({totalEstTime}s total)
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Quiz Title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#ca8a04] rounded-xl px-4 py-2.5 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E2E8F0] transition-all"
            />

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 whitespace-nowrap">Timer:</span>
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-[#E2E8F0]">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={timerInput}
                  onChange={(e) => setTimerInput(e.target.value)}
                  className="w-14 px-2 py-2 text-xs font-mono font-black text-center bg-transparent focus:outline-none text-slate-800"
                />
                <span className="text-xs text-slate-400 pr-2 select-none font-mono">s</span>
              </div>
              <button
                type="button"
                onClick={() => applyTimer()}
                className="qm-btn-teal px-4 min-h-[40px] text-xs font-semibold cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </AnimatedSection>

        {/* Question Cards Area */}
        {questions.length === 0 ? (
          /* Empty Questions Canvas */
          <AnimatedSection delay={0.08} className="bg-white border-2 border-dashed border-[#E2E8F0] rounded-3xl p-8 md:p-14 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#F7FAFC] border border-[#0194B4] flex items-center justify-center mx-auto shadow-sm">
              <AutoAwesomeIcon sx={{ fontSize: 30 }} className="text-[#0194B4]" />
            </div>
            <h3 className="text-base font-black text-slate-800">No questions added yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Start building your quiz by adding custom questions or generating sets with AI.
            </p>

            <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
              <button
                type="button"
                data-testid="empty-ai-generate-btn"
                onClick={() => setShowAiModal(true)}
                className="flex items-center gap-2 px-5 min-h-[42px] rounded-xl border border-[#0194B4] bg-[#F4BE38] hover:bg-[#0194B4] hover:text-white text-[#172B3A] text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <Sparkles size={15} />
                <span>AI Generate Questions</span>
              </button>

              <button
                type="button"
                onClick={addQ}
                className="qm-btn-teal flex items-center gap-2 px-5 min-h-[42px] text-xs font-semibold cursor-pointer"
              >
                <AddIcon sx={{ fontSize: 18 }} />
                <span>+ Add Blank Question</span>
              </button>
            </div>
          </AnimatedSection>
        ) : (
          /* Grid of Question Cards */
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {questions.map((q, qi) => {
                const choiceSymbols = ["▲", "◆", "●", "■", "★", "✦"];
                const badgeStyles = [
                  { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" }, // A: Blue
                  { bg: "#ecfeff", text: "#0e7490", border: "#a5f3fc" }, // B: Cyan
                  { bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" }, // C: Green
                  { bg: "#faf5ff", text: "#7e22ce", border: "#e9d5ff" }, // D: Purple
                  { bg: "#fff7ed", text: "#01738D", border: "#fed7aa" }, // E: Orange
                  { bg: "#fdf2f8", text: "#be185d", border: "#fbcfe8" }, // F: Pink
                ];

                return (
                  <AnimatedCard
                    key={qi}
                    index={qi}
                    baseDelay={0.06}
                    hoverLift={false}
                    className="bg-white border border-slate-200 hover:border-[#0194B4] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] font-mono font-black text-xs shadow-sm">
                            Q{String(qi + 1).padStart(2, "0")}
                          </span>
                          <span className="text-xs font-bold text-slate-700">Question #{qi + 1}</span>
                        </div>

                        {/* Individual Timer & Delete */}
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                            <TimerIcon sx={{ fontSize: 13 }} className="text-slate-500" />
                            <select
                              value={q.timer_seconds || defTimer}
                              onChange={(e) =>
                                updQ(qi, { ...q, timer_seconds: Number(e.target.value) })
                              }
                              className="bg-transparent text-xs font-mono font-bold text-slate-700 outline-none cursor-pointer"
                            >
                              {[10, 15, 20, 25, 30, 45, 60, 90, 120].map((t) => (
                                <option key={t} value={t}>
                                  {t}s
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => delQ(qi)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete this question"
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
                          </button>
                        </div>
                      </div>

                      {/* Question Text Area */}
                      <div className="mb-4">
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1">
                          Question Prompt
                        </label>
                        <textarea
                          rows={2}
                          value={q.text}
                          onChange={(e) => updQ(qi, { ...q, text: e.target.value })}
                          placeholder="e.g. Which metric represents the ratio of operating income to total revenue?"
                          className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#ca8a04] rounded-xl p-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E2E8F0] transition-all resize-none"
                        />
                      </div>

                      {/* Question Image (Upload or Default) */}
                      <div className="mb-4">
                        <QuestionImageField
                          image={q.image}
                          onChange={(nextImage) => updQ(qi, { ...q, image: nextImage })}
                          onError={(msg) => showToast(msg, false)}
                          inputId={`create-quiz-q-image-${qi}`}
                        />
                      </div>

                      {/* Options List */}
                      <div className="space-y-2 mb-3">
                        <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                          Answer Options (Select the correct one)
                        </label>

                        {q.choices.map((c, ci) => {
                          const symbol = choiceSymbols[ci] || String(ci + 1);
                          const bStyle = badgeStyles[ci % badgeStyles.length];

                          return (
                            <div
                              key={ci}
                              className={`flex items-center gap-2 p-2 rounded-xl border transition-all ${
                                c.is_correct
                                  ? "bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-300"
                                  : "bg-slate-50/60 border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              {/* Option Symbol Badge */}
                              <div
                                style={{
                                  background: bStyle.bg,
                                  color: bStyle.text,
                                  border: `1px solid ${bStyle.border}`,
                                }}
                                className="w-7 h-7 rounded-lg font-mono font-black text-sm flex items-center justify-center flex-shrink-0"
                              >
                                {symbol}
                              </div>

                              {/* Option Input */}
                              <input
                                type="text"
                                value={c.text}
                                onChange={(e) => updChoice(qi, ci, e.target.value)}
                                placeholder={`Option ${ci + 1}...`}
                                className="flex-1 bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                              />

                              {/* Correct Answer Checkbox / Radio */}
                              <button
                                type="button"
                                onClick={() => setCorrect(qi, ci)}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex-shrink-0 ${
                                  c.is_correct
                                    ? "bg-emerald-600 text-white shadow-sm"
                                    : "bg-white border border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600"
                                }`}
                              >
                                {c.is_correct ? (
                                  <>
                                    <CheckCircleIcon sx={{ fontSize: 13 }} />
                                    <span>Correct</span>
                                  </>
                                ) : (
                                  <>
                                    <RadioButtonUncheckedIcon sx={{ fontSize: 13 }} />
                                    <span>Set Correct</span>
                                  </>
                                )}
                              </button>

                              {/* Remove Option if > 2 */}
                              {q.choices.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => delChoice(qi, ci)}
                                  className="text-slate-300 hover:text-rose-500 text-xs px-1"
                                  title="Remove option"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {q.explanation && (
                        <div
                          data-testid={`create-quiz-q-explanation-${qi}`}
                          className="mb-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2 text-xs text-[#0C4A6E]"
                        >
                          <span className="font-bold">Explanation: </span>
                          <span>{q.explanation}</span>
                        </div>
                      )}
                    </div>

                    {/* Card Actions Footer */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      {q.choices.length < 6 ? (
                        <button
                          type="button"
                          onClick={() => addChoice(qi)}
                          className="text-[11px] font-bold text-[#0194B4] hover:text-[#01738D] hover:underline flex items-center gap-1"
                        >
                          + Add Option {choiceSymbols[q.choices.length] || ""}
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">Max 6 options</span>
                      )}

                      <span className="text-[11px] text-slate-400 font-mono">
                        {q.choices.find((c) => c.is_correct)?.text
                          ? `Answer set`
                          : "Needs correct answer"}
                      </span>
                    </div>
                  </AnimatedCard>
                );
              })}
            </div>

            {/* Bottom Add Question Button */}
            <div className="pt-4 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={addQ}
                  className="flex items-center gap-2 px-5 py-3 bg-white border-2 border-dashed border-[#0194B4] hover:border-[#0194B4] hover:bg-[#E6F7FA] text-[#01738D] rounded-2xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  <AddIcon sx={{ fontSize: 18 }} />
                  <span>+ Add Another Question</span>
                </button>

                <button
                  type="button"
                  data-testid="bottom-ai-generate-btn"
                  onClick={() => setShowAiModal(true)}
                  className="flex items-center gap-2 px-5 py-3 bg-[#E6F7FA] hover:bg-[#0194B4] hover:text-white border border-[#0194B4] text-[#01738D] rounded-2xl text-xs font-black transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  <Sparkles size={15} />
                  <span>AI Generate More</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-3 bg-[#F4BE38] hover:bg-[#0194B4] disabled:opacity-50 text-[#172B3A] border border-[#0194B4] rounded-2xl text-xs font-black transition-all shadow-lg active:scale-95"
                >
                  <SaveIcon sx={{ fontSize: 16 }} />
                  <span>{saving ? "Publishing Quiz..." : "Save & Publish Quiz"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      {showAiModal && (
        <AiGenerateQuizModal
          onClose={() => setShowAiModal(false)}
          onGenerated={handleAiGenerated}
          onAuthError={() => navigate("/admin-login")}
          defaultTimer={defTimer}
          hasExistingQuestions={questions.length > 0}
        />
      )}

      </main>
    </Page>
  );
}

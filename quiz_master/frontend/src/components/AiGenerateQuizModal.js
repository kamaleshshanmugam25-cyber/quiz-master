import React, { useState } from "react";
import axios from "axios";
import { Loader2, Sparkles, X } from "lucide-react";
import { apiUrl } from "../config";
import { normalizeQuestionImageForSave } from "../utils/questionImage";

const TOPIC_SUGGESTIONS = [
  "Maths",
  "Science",
  "Python",
  "JavaScript & React",
  "SQL & Databases",
  "Power BI",
  "AI & Machine Learning",
  "Data Analytics",
  "Cybersecurity",
  "General Knowledge",
];

const COUNT_PRESETS = [5, 10, 15, 20, 25];

const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
  { id: "mixed", label: "Mixed" },
];

const QUESTION_TYPES = [{ id: "MCQ", label: "MCQ (4 Options)" }];

export default function AiGenerateQuizModal({
  onClose,
  onGenerated,
  onAuthError,
  defaultTimer = 20,
  hasExistingQuestions = false,
}) {
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [questionType, setQuestionType] = useState("MCQ");
  const [mode, setMode] = useState(hasExistingQuestions ? "append" : "replace");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const parsedCount = Math.max(1, Math.min(30, parseInt(count, 10) || 0));

  const handleGenerate = async (e) => {
    e?.preventDefault();
    const trimmedTopic = topic.trim();
    const trimmedSubject = subject.trim() || trimmedTopic;
    if (!trimmedTopic) {
      setError("Please enter a quiz topic (for example: Python, Maths, or Science).");
      return;
    }
    const numericCount = parseInt(count, 10);
    if (!Number.isFinite(numericCount) || numericCount < 1 || numericCount > 30) {
      setError("Please choose how many questions you want (between 1 and 30).");
      return;
    }

    const token = localStorage.getItem("authToken");
    if (!token) {
      onAuthError?.();
      return;
    }

    setGenerating(true);
    setError("");

    try {
      const requestBody = {
        topic: trimmedTopic,
        subject: trimmedSubject,
        count: numericCount,
        difficulty,
        question_type: questionType,
        timer_seconds: defaultTimer,
      };

      const res = await axios.post(
        apiUrl("api/quiz/ai-generate/"),
        requestBody,
        {
          headers: {
            Authorization: `Token ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const generatedQuestions = (res.data?.questions || []).map((q) => ({
        text: q.text || q.question,
        explanation: q.explanation || "",
        timer_seconds: Number(q.timer_seconds) || defaultTimer,
        image: normalizeQuestionImageForSave(q.image),
        choices: (q.choices || []).map((c) => ({
          text: c.text,
          is_correct: Boolean(c.is_correct),
        })),
      }));

      if (!generatedQuestions.length) {
        setError("No questions were generated. Please try another topic.");
        return;
      }

      onGenerated?.({
        title: res.data?.title || `${trimmedTopic} Quiz`,
        topic: trimmedTopic,
        subject: trimmedSubject,
        source: res.data?.source || "gemini",
        questions: generatedQuestions,
        replace: !hasExistingQuestions || mode === "replace",
      });
    } catch (err) {
      if (err.response?.status === 401) {
        onAuthError?.();
        return;
      }
      setError(
        err.response?.data?.error ||
          "Could not generate questions right now. Please try again."
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      data-testid="ai-generate-modal"
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !generating) onClose?.();
      }}
    >
      <form
        onSubmit={handleGenerate}
        className="w-full max-w-xl bg-white border-2 border-[#0194B4] rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 bg-gradient-to-r from-[#0194B4] to-[#01738D] flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F4BE38] text-[#172B3A] flex items-center justify-center shadow-sm">
              <Sparkles size={18} strokeWidth={2.4} />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight m-0">
                AI Question Generator
              </h3>
              <p className="text-xs text-[#E6F7FA] font-medium m-0">
                Enter any topic and pick how many questions you want
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => onClose?.()}
            aria-label="Close AI generator"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-6 space-y-5 bg-[#F8FAFC] max-h-[75vh] overflow-y-auto">
          <div>
            <label
              htmlFor="ai-topic-input"
              className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5"
            >
              1. Quiz Topic *
            </label>
            <input
              id="ai-topic-input"
              data-testid="ai-topic-input"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setError("");
              }}
              placeholder="e.g. Maths, Science, Python, SQL, Space..."
              className="w-full bg-white border border-slate-300 focus:border-[#0194B4] rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#98E8DE]"
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TOPIC_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setTopic(item);
                    setError("");
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    topic.trim().toLowerCase() === item.toLowerCase()
                      ? "bg-[#0194B4] text-white border-[#0194B4]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-[#0194B4] hover:text-[#01738D]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ai-count-input"
              className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5"
            >
              2. How many questions do you want? (1–30)
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                id="ai-count-input"
                data-testid="ai-count-input"
                type="number"
                min={1}
                max={30}
                value={count}
                onChange={(e) => {
                  setCount(e.target.value);
                  setError("");
                }}
                className="w-24 bg-white border border-slate-300 focus:border-[#0194B4] rounded-xl px-3 py-2 text-sm font-mono font-black text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#98E8DE]"
              />
              <div className="flex flex-wrap gap-1.5">
                {COUNT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setCount(preset);
                      setError("");
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                      Number(count) === preset
                        ? "bg-[#F4BE38] text-[#172B3A] border-[#0194B4]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#0194B4]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5">
                3. Difficulty
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      difficulty === d.id
                        ? "bg-[#0194B4] text-white border-[#0194B4]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#0194B4]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {hasExistingQuestions && (
              <div>
                <div className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5">
                  Add Mode
                </div>
                <div className="flex gap-1.5">
                  {[
                    { id: "append", label: "Add to Quiz" },
                    { id: "replace", label: "Replace Existing" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMode(opt.id)}
                      className={`flex-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        mode === opt.id
                          ? "bg-[#F4BE38] text-[#172B3A] border-[#0194B4]"
                          : "bg-white text-slate-600 border-slate-200 hover:border-[#0194B4]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ai-subject-input"
                className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5"
              >
                Subject
              </label>
              <input
                id="ai-subject-input"
                data-testid="ai-subject-input"
                type="text"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setError("");
                }}
                placeholder="e.g. Computer Science, Mathematics, Physics"
                className="w-full bg-white border border-slate-300 focus:border-[#0194B4] rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#98E8DE]"
              />
            </div>

            <div>
              <label
                htmlFor="ai-question-type-select"
                className="block text-xs font-extrabold text-[#172B3A] uppercase tracking-wider mb-1.5"
              >
                Question Type
              </label>
              <select
                id="ai-question-type-select"
                data-testid="ai-question-type-select"
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                className="w-full bg-white border border-slate-300 focus:border-[#0194B4] rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#98E8DE]"
              >
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt.id} value={qt.id}>
                    {qt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700"
            >
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={generating}
            onClick={() => onClose?.()}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={generating}
            data-testid="ai-submit-btn"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4BE38] hover:bg-[#0194B4] hover:text-white border border-[#0194B4] text-[#172B3A] text-xs font-black transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>
                  Generate {parsedCount} Question{parsedCount === 1 ? "" : "s"}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

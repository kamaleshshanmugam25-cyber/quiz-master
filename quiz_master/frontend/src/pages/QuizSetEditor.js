import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl } from "../config";
import axios from "axios";
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import DeleteIcon from "@mui/icons-material/Delete";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import TimerIcon from "@mui/icons-material/Timer";
import AdminSidebar from "../components/AdminSidebar";
import VideoLoader from "../components/VideoLoader";
import { useIsInsideAdminLayout } from "../context/AdminUIContext";
import logo from "../assets/VDlogo.png";

function emptyChoice() {
  return { text: "", is_correct: false };
}

export default function QuizSetEditor() {
  const { quizSetId } = useParams();
  const navigate = useNavigate();
  const isInsideAdminLayout = useIsInsideAdminLayout();
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [commonTimer, setCommonTimer] = useState(20);
  const token = localStorage.getItem("authToken");

  const defaultTimeLimit = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("adminSettings") || "{}");
      const value = Number(stored?.timeLimit);
      return Number.isFinite(value) && value > 0 ? value : 20;
    } catch {
      return 20;
    }
  }, []);

  useEffect(() => {
    const loadQuizSet = async () => {
      try {
        const response = await axios.get(apiUrl(`api/quizsets/${quizSetId}/`), {
          headers: { Authorization: `Token ${token}` },
        });
        setTitle(response.data.title);
        const loadedQs = response.data.questions || [];
        // Derive common timer from the first question's timer, fallback to defaultTimeLimit
        const firstTimer = loadedQs[0]?.timer_seconds || defaultTimeLimit;
        setCommonTimer(firstTimer);
        const normalized = loadedQs.map((q) => ({
          ...q,
          timer_seconds: q.timer_seconds || defaultTimeLimit,
        }));
        setQuestions(normalized);
      } catch (error) {
        console.error("Failed to load quiz set:", error);
        alert("Failed to load quiz set");
        navigate("/admin/library");
      } finally {
        setLoading(false);
      }
    };
    if (quizSetId) loadQuizSet();
  }, [quizSetId, token, navigate, defaultTimeLimit]);

  // When common timer changes, apply to all questions
  const handleCommonTimerChange = (val) => {
    const secs = Math.max(5, Math.min(300, parseInt(val) || 20));
    setCommonTimer(secs);
    setQuestions((prev) => prev.map((q) => ({ ...q, timer_seconds: secs })));
  };

  const addQuestion = () => {
    setQuestions([
      ...questions,
      { text: "", timer_seconds: commonTimer, image: null, choices: [emptyChoice(), emptyChoice()] },
    ]);
  };

  const updateQuestion = (i, newQ) => {
    const copy = [...questions];
    copy[i] = newQ;
    setQuestions(copy);
  };

  const removeQuestion = (index) => setQuestions(questions.filter((_, i) => i !== index));

  const addChoice = (qi) => {
    const copy = [...questions];
    copy[qi].choices.push(emptyChoice());
    setQuestions(copy);
  };

  const updateChoice = (qi, ci, newChoice) => {
    const copy = [...questions];
    copy[qi].choices[ci] = newChoice;
    setQuestions(copy);
  };

  const removeChoice = (qi, ci) => {
    const copy = [...questions];
    copy[qi].choices.splice(ci, 1);
    setQuestions(copy);
  };

  const saveQuizSet = async () => {
    if (!title.trim()) { alert("Please enter a title for the quiz set"); return; }
    if (questions.length === 0) { alert("Please add at least one question"); return; }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) { alert(`Please enter text for question ${i + 1}`); return; }
      if (q.choices.length < 2) { alert(`Question ${i + 1} must have at least 2 choices`); return; }
      if (!q.choices.some((c) => c.is_correct)) { alert(`Question ${i + 1} must have at least one correct answer`); return; }
    }
    setSaving(true);
    try {
      await axios.put(apiUrl(`api/quizsets/${quizSetId}/`), { title, questions }, {
        headers: { Authorization: `Token ${token}` },
      });
      alert("Quiz set updated successfully!");
      navigate("/admin/library");
    } catch (error) {
      console.error("Failed to update quiz set:", error);
      alert("Failed to update quiz set");
    } finally {
      setSaving(false);
    }
  };

  const deleteQuizSet = async () => {
    if (!window.confirm("Are you sure you want to delete this quiz set? This action cannot be undone.")) return;
    try {
      await axios.delete(apiUrl(`api/quizsets/${quizSetId}/`), {
        headers: { Authorization: `Token ${token}` },
      });
      alert("Quiz set deleted successfully!");
      navigate("/admin/library");
    } catch (error) {
      console.error("Failed to delete quiz set:", error);
      alert("Failed to delete quiz set");
    }
  };

  if (loading) {
    return <VideoLoader title="Loading quiz set..." subtitle="Fetching questions and options" />;
  }

  return (
    <div className={`${isInsideAdminLayout ? "flex-1" : "min-h-screen"} bg-[#E6F7FA] flex`}>
      {!isInsideAdminLayout && <AdminSidebar />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0] shadow-sm pl-16 md:pl-5 pr-3 md:pr-5 py-2.5 min-h-[60px] flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <img src={logo} alt="logo" className="h-5 md:h-6 hidden sm:block flex-shrink-0" />
            <div className="hidden sm:block w-px h-4 bg-gray-200 flex-shrink-0" />
            <span className="text-xs font-bold text-gray-700 uppercase tracking-wide truncate">Edit Quiz</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => navigate("/admin/library")}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#0194B4] transition-colors px-2 py-1.5 rounded-lg hover:bg-[#E6F7FA]"
            >
              <ArrowBackIcon sx={{ fontSize: 14 }} /> Back
            </button>
            <button
              onClick={saveQuizSet}
              disabled={saving}
              className="flex items-center gap-1.5 text-xs font-bold bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] hover:bg-[#0194B4] disabled:opacity-50 px-3 py-1.5 rounded-lg transition-colors"
            >
              <SaveIcon sx={{ fontSize: 14 }} /> {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={deleteQuizSet}
              className="flex items-center gap-1.5 text-xs font-bold text-white bg-[#DC2626] hover:bg-[#DC2626] px-3 py-1.5 rounded-lg transition-colors"
            >
              <DeleteIcon sx={{ fontSize: 14 }} /> Delete
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-3 md:p-5 space-y-4">

          {/* Title + Common Timer row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Quiz title */}
            <div className="sm:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-sm">
              <label className="block text-[10px] font-bold text-[#0194B4] uppercase tracking-wide mb-1.5">Quiz Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter quiz set title"
                className="w-full border border-[#0194B4] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0194B4] text-gray-800"
              />
            </div>

            {/* Common timer */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-1.5 mb-1.5">
                <TimerIcon sx={{ fontSize: 14 }} className="text-[#ca8a04]" />
                <label className="text-[10px] font-bold text-[#0194B4] uppercase tracking-wide">Timer (all questions)</label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={commonTimer}
                  onChange={(e) => handleCommonTimerChange(e.target.value)}
                  className="w-20 border border-[#0194B4] rounded-lg px-2 py-2 text-sm font-bold text-center text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0194B4]"
                />
                <span className="text-xs text-gray-400 font-medium">seconds</span>
              </div>
              <p className="text-[10px] text-gray-400 mt-1.5">Applies to all questions (5–300 s)</p>
            </div>
          </div>

          {/* Questions header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-800">Questions <span className="text-[#0194B4]">({questions.length})</span></h2>
              <p className="text-[11px] text-gray-400 mt-0.5">Add, edit or remove questions</p>
            </div>
            <button
              onClick={addQuestion}
              className="flex items-center gap-1.5 text-xs font-bold bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] hover:bg-[#0194B4] px-3 py-2 rounded-lg shadow-sm transition-colors"
            >
              <AddIcon sx={{ fontSize: 14 }} /> Add Question
            </button>
          </div>

          {/* Questions list */}
          {questions.length === 0 ? (
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl py-14 bg-white text-center">
              <p className="text-gray-400 text-sm font-medium">No questions yet.</p>
              <p className="text-gray-400 text-xs mt-0.5">Click "Add Question" to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((question, qi) => (
                <div key={qi} className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm overflow-hidden">

                  {/* Question header */}
                  <div className="flex items-center justify-between px-4 py-2.5 bg-[#E6F7FA] border-b border-[#E2E8F0]">
                    <span className="text-xs font-bold text-[#01738D] uppercase tracking-wide">Question {qi + 1}</span>
                    <button
                      onClick={() => removeQuestion(qi)}
                      className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <DeleteIcon sx={{ fontSize: 16 }} />
                    </button>
                  </div>

                  <div className="p-4 space-y-3">
                    {/* Question text */}
                    <textarea
                      value={question.text}
                      onChange={(e) => updateQuestion(qi, { ...question, text: e.target.value })}
                      placeholder="Enter question text"
                      rows={2}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-[#0194B4]"
                    />

                    {/* Question image */}
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Question Image (optional)</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => updateQuestion(qi, { ...question, image: reader.result });
                          reader.readAsDataURL(file);
                        }}
                        className="text-xs text-gray-500"
                      />
                      {question.image && (
                        <div className="flex items-center gap-2 mt-2">
                          <img src={question.image} alt="preview" className="h-16 w-24 object-cover rounded-lg border border-gray-200" />
                          <button
                            onClick={() => updateQuestion(qi, { ...question, image: null })}
                            className="text-xs text-red-500 hover:underline"
                          >Remove</button>
                        </div>
                      )}
                    </div>

                    {/* Choices */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Choices ({question.choices.length})</label>
                        <button
                          onClick={() => addChoice(qi)}
                          className="flex items-center gap-1 text-[10px] font-semibold text-[#0194B4] hover:text-[#01738D] px-2 py-1 rounded-lg hover:bg-[#E6F7FA] transition-colors"
                        >
                          <AddIcon sx={{ fontSize: 12 }} /> Add Choice
                        </button>
                      </div>
                      <div className="space-y-2">
                        {question.choices.map((choice, ci) => (
                          <div
                            key={ci}
                            className={`flex items-start gap-2 p-2.5 rounded-lg border transition-colors ${choice.is_correct ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"}`}
                          >
                            {/* Correct radio */}
                            <input
                              type="radio"
                              name={`q-${qi}`}
                              checked={choice.is_correct}
                              onChange={() => {
                                const updated = question.choices.map((c, i) => ({ ...c, is_correct: i === ci }));
                                updateQuestion(qi, { ...question, choices: updated });
                              }}
                              className="mt-2 cursor-pointer accent-green-500 flex-shrink-0"
                            />
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <input
                                type="text"
                                value={choice.text}
                                onChange={(e) => updateChoice(qi, ci, { ...choice, text: e.target.value })}
                                placeholder={`Choice ${ci + 1}`}
                                className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0194B4] bg-white"
                              />
                              {/* Choice image */}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => updateChoice(qi, ci, { ...choice, image: reader.result });
                                  reader.readAsDataURL(file);
                                }}
                                className="text-[10px] text-gray-400"
                              />
                              {choice.image && (
                                <div className="flex items-center gap-2">
                                  <img src={choice.image} alt="choice preview" className="h-10 w-16 object-cover rounded border border-gray-200" />
                                  <button onClick={() => updateChoice(qi, ci, { ...choice, image: null })} className="text-[10px] text-red-500 hover:underline">Remove</button>
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => removeChoice(qi, ci)}
                              disabled={question.choices.length <= 2}
                              className="p-1 rounded text-gray-300 hover:text-red-500 disabled:opacity-30 flex-shrink-0 mt-1"
                            >
                              <DeleteIcon sx={{ fontSize: 14 }} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Bottom action row */}
          {questions.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2 pb-6">
              <button
                onClick={saveQuizSet}
                disabled={saving}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-sm font-bold bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] hover:bg-[#0194B4] disabled:opacity-50 px-6 py-2.5 rounded-xl shadow-sm transition-colors"
              >
                <SaveIcon sx={{ fontSize: 16 }} /> {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={deleteQuizSet}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-sm font-bold text-white bg-[#DC2626] hover:bg-[#DC2626] px-6 py-2.5 rounded-xl shadow-sm transition-colors"
              >
                <DeleteIcon sx={{ fontSize: 16 }} /> Delete Quiz Set
              </button>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import Snackbar from "@mui/material/Snackbar";
import MuiAlert from "@mui/material/Alert";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  TextField, 
  Typography,
  Stack,
} from "@mui/material"; 
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI } from "../context/AdminUIContext";
import { useProfile } from "../context/ProfileContext";
import logo from "../assets/VDlogo.png";

function emptyChoice() {
  return { text: "", is_correct: false, image: null };
}

export default function CreateQuiz() {
  const ui = useAdminUI();
  const [popup, setPopup] = useState({
  open: false,
  message: "",
  severity: "success", // "success" | "error" | "warning" | "info"
});
  const profile = useProfile();
  const adminName = useMemo(() => {
    const n = localStorage.getItem("adminName") || localStorage.getItem("username") || "Admin";
    return typeof n === "string" && n.trim().length > 0 ? n.trim() : "Admin";
  }, []);
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [decorativeElements, setDecorativeElements] = useState([]);
  const navigate = useNavigate();
  // Default time limit management (saved value and input draft)
  const [defaultTimeLimit, setDefaultTimeLimit] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("adminSettings") || "{}");
      const value = Number(stored?.timeLimit);
      return Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  });
  const [defaultTimerInput, setDefaultTimerInput] = useState(() => Number(defaultTimeLimit) || 0);

  // Persist the default time limit and apply immediately
  const saveDefaultTimeLimit = () => {
    const next = Math.max(0, Number(defaultTimerInput) || 0);
    setDefaultTimeLimit(next);
    localStorage.setItem("adminSettings", JSON.stringify({ timeLimit: next }));
  };

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [parsedPreview, setParsedPreview] = useState([]);

  // When defaultTimeLimit is a positive value, propagate to all existing questions and preview
  useEffect(() => {
    if (Number(defaultTimeLimit) > 0) {
      setQuestions(prev => prev.map(q => ({ ...q, timer_seconds: Number(defaultTimeLimit) })));
      setParsedPreview(prev => prev.map(q => ({ ...q, timer_seconds: Number(defaultTimeLimit) })));
    }
  }, [defaultTimeLimit]);

  const handlePdfSelected = async (file) => {
    if (!file) return;
    setPdfError("");
    setUploadingPdf(true);
    try {
      const token = localStorage.getItem("authToken");
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(apiUrl("api/quiz/upload-pdf/"), {
        method: "POST",
        headers: {
          Authorization: `Token ${token}`
        },
        body: form
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Upload failed (${res.status})`);
      }
      const data = await res.json();
      const imported = Array.isArray(data.questions) ? data.questions : [];
      const normalized = defaultTimeLimit > 0
        ? imported.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
        : imported.map(q => ({ ...q, timer_seconds: q.timer_seconds || 20 }));
      setParsedPreview(normalized);
      setQuestions(normalized);
      if (typeof data.title === "string" && data.title.trim().length > 0) {
        setTitle(data.title.trim());
      }
    } catch (e) {
      setPdfError(e.message || "Failed to upload PDF");
    } finally {
      setUploadingPdf(false);
    }
  };

  const removeQuestion = (questionIndex) => {
    const updated = questions.filter((_, idx) => idx !== questionIndex);
    setQuestions(updated);
  };

  const addQuestion = () =>
    setQuestions([
      ...questions,
      { text: "", timer_seconds: defaultTimeLimit > 0 ? defaultTimeLimit : 20, image: null, choices: [emptyChoice(), emptyChoice()] },
    ]);

  const updateQuestion = (i, newQ) => {
    const copy = [...questions];
    copy[i] = newQ;
    setQuestions(copy);
  };

  const saveQuiz = async () => {
  try {
    const token = localStorage.getItem("authToken");
    const preparedQuestions = defaultTimeLimit > 0
      ? questions.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
      : questions;
    const payload = { title, questions: preparedQuestions };

    await axios.post(apiUrl("api/quizsets/"), payload, {
      headers: { Authorization: `Token ${token}` },
    });

    setPopup({
      open: true,
      message: "✅ Quiz set created successfully!",
      severity: "success",
    });

    setTitle("");
    setQuestions([]);
  } catch (e) {
    setPopup({
      open: true,
      message: "❌ Failed to save quiz. Please try again.",
      severity: "error",
    });
  }
};

  return (
    <Box sx={{
      fontFamily: "'Montserrat', sans-serif",
      minHeight: "125vh",
      background: "var(--admin-bg)",
      position: "relative",
      overflow: "hidden",
      display: "flex"
    }}>
      {/* Fixed Sidebar */}
      <Box sx={{
        position: "fixed",
        left: 0,
        top: 0,
        height: "100vh",
        zIndex: 1000,
        overflowY: "hidden",
        '@media (max-width: 768px)': {
          transform: 'translateX(-100%)',
          transition: 'transform 0.3s ease',
          '&.open': {
            transform: 'translateX(0)'
          }
        }
      }}>
        <AdminSidebar />
      </Box>

      {/* Main Content Area */}
      <Box sx={{
        marginLeft: { xs: 0, md: "260px" },
        width: { xs: "100%", md: "calc(100% - 260px)" },
        minHeight: "100vh",
        maxHeight: "100vh",
        overflowY: "auto",
        position: "flex",
        transition: "margin-left 0.3s ease"
      }}>
        <Container 
          maxWidth="xl" 
          sx={{ 
            py: 4, 
            position: "relative", 
            zIndex: 1,
            px: { xs: 2, sm: 3, md: 4 }
          }}
        >
          {/* Header Section */}
          <Box sx={{ textAlign: "center", mb: 4 }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "16px",
              flexWrap: "wrap"
            }}>
              <div style={{
                width: "80px",
                height: "80px",
                marginRight: "16px",
                }}>
                <img src={logo} alt="Logo" />
              </div>
              <div style={{ textAlign: "left" }}>
                <h1 style={{ 
                  margin: 0, 
                  fontSize: "clamp(1.5rem, 5vw, 2rem)", 
                  fontWeight: "900",
                  color: "#302d2b",
                  borderColor: "#f5eae5ff",
                }}>
                  Create New Quiz
                </h1>
              </div>
            </div>
          </Box>

          {/* Main Quiz Creation Card */}
          <Box sx={{ 
            display: "flex", 
            justifyContent: "center", 
            width: "100%",
            mb: 4
          }}>
            <Card sx={{ 
              maxWidth: 800, 
              width: "100%",
              borderRadius: 3,
              boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
              background: "rgba(255,255,255,0.98)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)"
            }}>
              <CardContent sx={{ p: { xs: 2, sm: 3, md: 4 } }}>
                <Typography variant="h5" sx={{ 
                  mb: 3, 
                  color: "#1e3a8a", 
                  fontWeight: 600,
                  textAlign: "center",
                  fontSize: { xs: "1.25rem", sm: "1.5rem" }
                }}>
                  Create New Quiz
                </Typography>
                
                {/* Title + Default Timer inline row */}
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, mb: 3, flexWrap: "wrap" }}>
                  <Box sx={{ flex: 1, minWidth: 240 }}>
                    <TextField
                      fullWidth
                      label="Quiz Title"
                      placeholder="Enter Quiz Title..."
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          saveQuiz();
                        }
                      }}
                      sx={{ 
                        "& .MuiOutlinedInput-root": {
                          borderRadius: 2,
                          "&:hover .MuiOutlinedInput-notchedOutline": {
                            borderColor: "#6a11cb"
                          }
                        }
                      }}
                      required
                    />
                  </Box>
                  {/* Small box with input + save button for default timer */}
                  
                    <TextField
                      type="number"
                      label="Default Timer (s)"
                      value={defaultTimerInput}
                      inputProps={{ min: 0, max: 300 }}
                      onChange={(e) => setDefaultTimerInput(parseInt(e.target.value, 10) || 0)}
                      size="medium"
                      sx={{ width: 140 }}
                    />
                    <Button
                      variant="contained"
                      onClick={saveDefaultTimeLimit}
                      size="medium"
                      sx={{
                        background: "var(--admin-link)",
                        px: 1,          // smaller horizontal padding
                        py: 0.3,        // smaller vertical padding
                        fontSize: "0.75rem", // smaller text
                        fontWeight: 600,
                        minWidth: "60px",
                        }}
                    >
                      Set
                    </Button>                 
                </Box>
                
                <Stack 
                  direction={{ xs: "column", sm: "row" }} 
                  spacing={2} 
                  sx={{ justifyContent: "center" }}
                >
                  {/* PDF Upload */}
                  <Button
                    component="label"
                    variant="outlined"
                    disabled={uploadingPdf}
                    sx={{
                      border: "var(--admin-button) 2px solid ",
                      borderRadius: "10px",
                      px: 3,
                      py: 1.5,
                      color: "var(--admin-button)",
                      fontWeight: 600,
                      width: { xs: "100%", sm: "auto" }
                    }}
                  >
                    {uploadingPdf ? "Uploading..." : "Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf"
                      hidden
                      onChange={(e) => handlePdfSelected(e.target.files && e.target.files[0])}
                    />
                  </Button>
                  <Button 
                    variant="contained" 
                    startIcon={<AddIcon />} 
                    onClick={addQuestion}
                    sx={{
                      background: "var(--admin-link)",
                      borderRadius: "10px",
                      px: 3,
                      py: 1.5,
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)",
                      width: { xs: "100%", sm: "auto" },
                      "&:hover": {
                        background: "var(--admin-link)",
                        transform: "translateY(-2px)",
                        boxShadow: "0 6px 16px rgba(59, 130, 246, 0.4)"
                      },
                      transition: "all 0.3s ease"
                    }}
                  >
                    Add Question
                  </Button>
                  <Button 
                    variant="contained" 
                    startIcon={<SaveIcon />} 
                    onClick={saveQuiz}
                    sx={{
                      background: "var(--admin-link)",
                      borderRadius: "10px",
                      px: 3,
                      py: 1.5,
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
                      width: { xs: "100%", sm: "auto" },
                      "&:hover": {
                        background: "var(--admin-link)",
                        transform: "translateY(-2px)",
                        boxShadow: "0 6px 16px rgba(51, 180, 137, 0.4)"
                      },
                      transition: "all 0.3s ease"
                    }}
                  >
                    Save Quiz
                  </Button>
                </Stack>
                <Snackbar
  open={popup.open}
  autoHideDuration={3000}
  onClose={() => setPopup({ ...popup, open: false })}
  anchorOrigin={{ vertical: "top", horizontal: "center" }}
  sx={{
    zIndex: 2000,
    top: "38px", // 👈 Distance from top in px
    "& .MuiPaper-root": {
      borderRadius: "12px",
      minWidth: "320px",
      textAlign: "center",
      boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
    },
  }}
>
  <MuiAlert
    elevation={6}
    variant="filled"
    severity={popup.severity}
    onClose={() => setPopup({ ...popup, open: false })}
    sx={{
      fontSize: "1rem",
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {popup.message}
  </MuiAlert>
</Snackbar>



                {pdfError && (
                  <Typography variant="body2" sx={{ color: "#b91c1c", mt: 1, textAlign: "center" }}>
                    {pdfError}
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Box>

          {/* Questions Grid */}
          <Box sx={{ 
            display: "grid", 
            gridTemplateColumns: { 
              xs: "1fr", 
              sm: "repeat(2, 1fr)", 
              lg: "repeat(3, 1fr)" 
            }, 
            gap: 3,
            width: "100%",
            maxWidth: "100%"
          }}>
            {questions.map((q, i) => (
              <Box key={i} sx={{ width: "100%", minWidth: 0 }}>
                <Card sx={{ 
                  borderRadius: 3,
                  boxShadow: "0 8px 25px rgba(0,0,0,0.2)",
                  background: "rgba(255,255,255,0.95)",
                  backdropFilter: "blur(10px)",
                  border: "1px solid rgba(255,255,255,0.3)",
                  transition: "all 0.3s ease",
                  width: "100%",
                  "&:hover": {
                    transform: "translateY(-5px)",
                    boxShadow: "0 12px 35px rgba(0,0,0,0.25)"
                  }
                }}>
                  <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Typography variant="h6" sx={{ 
                      mb: 2, 
                      color: "#1e3a8a", 
                      fontWeight: 600,
                      fontSize: { xs: "1rem", sm: "1.25rem" }
                    }}>
                      Question {i + 1}
                    </Typography>
                    
                    <TextField
                      fullWidth
                      label="Question Text"
                      value={q.text}
                      onChange={(e) => updateQuestion(i, { ...q, text: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          saveQuiz();
                        }
                      }}
                      sx={{ mb: 2 }}
                      required
                    />

                    {/* Optional Image Upload for Question */}
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ color: "#6b7280", mb: 1, fontWeight: 600 }}>
                        Question Image (optional)
                      </Typography>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files && e.target.files[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            updateQuestion(i, { ...q, image: reader.result });
                          };
                          reader.readAsDataURL(file);
                        }}
                        style={{ display: "block" }}
                      />

                      {q.image && (
                        <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                          <img
                            src={q.image}
                            alt="Question preview"
                            style={{
                              maxWidth: 160,
                              maxHeight: 100,
                              borderRadius: 8,
                              border: "1px solid #e5e7eb",
                              objectFit: "cover"
                            }}
                          />
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            onClick={() => updateQuestion(i, { ...q, image: null })}
                          >
                            Remove
                          </Button>
                        </Box>
                      )}
                    </Box>
                    
                    {defaultTimeLimit > 0 ? (
                      <TextField
                        type="number"
                        label="Timer (seconds)"
                        value={defaultTimeLimit}
                        InputProps={{ readOnly: true }}
                        disabled
                        sx={{ mb: 2, width: "100%", maxWidth: "150px" }}
                        helperText="Using admin default time limit"
                      />
                    ) : (
                      <TextField
                        type="number"
                        label="Timer (seconds)"
                        value={q.timer_seconds}
                        inputProps={{ min: 5, max: 300 }}
                        onChange={(e) =>
                          updateQuestion(i, { ...q, timer_seconds: Number(e.target.value) })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            saveQuiz();
                          }
                        }}
                        sx={{ mb: 2, width: "100%", maxWidth: "150px" }}
                      />
                    )}
                    
                    <Typography variant="subtitle1" sx={{ 
                      mb: 2, 
                      color: "#374151", 
                      fontWeight: 600 
                    }}>
                      Choices:
                    </Typography>
                    
                    <Stack spacing={2} sx={{ mb: 2 }}>
                      {q.choices.map((c, ci) => (
                        <Box key={ci} sx={{ mb: 1.5 }}>
                          <Stack direction="row" spacing={2} alignItems="center" sx={{ flexWrap: { xs: "wrap", sm: "nowrap" } }}>
                            <TextField
                              label={`Choice ${ci + 1}`}
                              value={c.text}
                              onChange={(e) => {
                                const nc = q.choices.map((x, idx) =>
                                  idx === ci ? { ...x, text: e.target.value } : x
                                );
                                updateQuestion(i, { ...q, choices: nc });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveQuiz();
                                }
                              }}
                              sx={{ flexGrow: 1, minWidth: { xs: "100%", sm: "auto" } }}
                            />
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                              <input 
                                type="radio"
                                name={`correct-choice-${i}`}
                                checked={c.is_correct}
                                onChange={() => {
                                  const nc = q.choices.map((x, idx) => ({
                                    ...x,
                                    is_correct: idx === ci,
                                  }));
                                  updateQuestion(i, { ...q, choices: nc });
                                }}
                                style={{ accentColor: "#106db9ff", width: 18, height: 18 }}
                              />
                              <span style={{ marginLeft: 4 }}>Correct</span>
                            </Box>
                          </Stack>

                          {/* Optional Image Upload for Choice */}
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="body2" sx={{ color: "#6b7280", mb: 0.5, fontWeight: 600 }}>
                              Choice Image (optional)
                            </Typography>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files && e.target.files[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  const nc = q.choices.map((x, idx) =>
                                    idx === ci ? { ...x, image: reader.result } : x
                                  );
                                  updateQuestion(i, { ...q, choices: nc });
                                };
                                reader.readAsDataURL(file);
                              }}
                              style={{ display: "block" }}
                            />

                            {c.image && (
                              <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                                <img
                                  src={c.image}
                                  alt={`Choice ${ci + 1} preview`}
                                  style={{
                                    maxWidth: 120,
                                    maxHeight: 80,
                                    borderRadius: 8,
                                    border: "1px solid #e5e7eb",
                                    objectFit: "cover"
                                  }}
                                />
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="error"
                                  onClick={() => {
                                    const nc = q.choices.map((x, idx) =>
                                      idx === ci ? { ...x, image: null } : x
                                    );
                                    updateQuestion(i, { ...q, choices: nc });
                                  }}
                                >
                                  Remove
                                </Button>
                              </Box>
                            )}
                          </Box>
                        </Box>
                      ))}

                      {/* Footer actions: Add Choice (left) and Cancel (right) */}
                      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                        <Button
                          size="small"
                          variant="text"
                          onClick={() => {
                            const nc = [...q.choices, emptyChoice()];
                            updateQuestion(i, { ...q, choices: nc });
                          }}
                          sx={{ 
                            color: "#6a11cb",
                            fontWeight: 600,
                            "&:hover": {
                              background: "rgba(106, 17, 203, 0.1)"
                            }
                          }}
                        >
                          + Add Choice
                        </Button>

                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => removeQuestion(i)}
                          sx={{
                            borderColor: "#ef4444",
                            color: "#ef4444",
                            px: 2,
                            py: 0.75,
                            borderRadius: "8px",
                            fontWeight: 600,
                            transition: "all 0.2s ease",
                            "&:hover": {
                              backgroundColor: "#ef4444",
                              borderColor: "#ef4444",
                              color: "#fff"
                            }
                          }}
                        >
                          Cancel
                        </Button>
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>
              </Box>
            ))}
          </Box>
        </Container>
      </Box>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        
        @media (max-width: 768px) {
          .sidebar-toggle {
            display: block !important;
          }
        }
      `}</style>
    </Box>
  );
}
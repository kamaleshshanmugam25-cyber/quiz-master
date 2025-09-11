import React, { useState, useEffect, useMemo} from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import { QRCode } from "react-qrcode-logo";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Container,
  Grid,
  IconButton,
  TextField,
  Typography,
  Stack,
  List,
  ListItem,
  ListItemIcon,
  ListItemText
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import SettingsIcon from "@mui/icons-material/Settings";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import AssessmentIcon from "@mui/icons-material/Assessment";

import LogoutIcon from "@mui/icons-material/Logout";
import logo from "../assets/logo.png";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI } from "../context/AdminUIContext";

function emptyChoice() {
  return { text: "", is_correct: false, image: null };
}

export default function AdminPanel() {
  const ui = useAdminUI();
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [sessionCode, setSessionCode] = useState(null);
  const [decorativeElements, setDecorativeElements] = useState([]);
  const [isQuizSectionCollapsed, setIsQuizSectionCollapsed] = useState(true);
  const navigate = useNavigate();

  // Read default time limit from admin settings stored globally in localStorage
  const defaultTimeLimit = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("adminSettings") || "{}");
      const value = Number(stored?.timeLimit);
      return Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  }, []);

  // PDF upload & preview state
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [parsedPreview, setParsedPreview] = useState([]);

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
      // Enforce default time if present
      const normalized = defaultTimeLimit > 0
        ? imported.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
        : imported.map(q => ({ ...q, timer_seconds: q.timer_seconds || 20 }));
      setParsedPreview(normalized);
      // Also load into editable questions grid so admin can refine directly
      setQuestions(normalized);
      // Auto-fill quiz title if provided by backend
      if (typeof data.title === "string" && data.title.trim().length > 0) {
        setTitle(data.title.trim());
      }
      if (isQuizSectionCollapsed) setIsQuizSectionCollapsed(false);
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

  const menuItems = [
    { name: "Dashboard", icon: <DashboardIcon />, onClick: () => console.log("Dashboard clicked") },
    { name: "Library", icon: <LibraryBooksIcon />, onClick: () => navigate("/admin/quiz-management") },
    { name: "Users", icon: <PeopleIcon />, onClick: () => console.log("Users clicked") },
    { name: "Reports", icon: <AssessmentIcon />, onClick: () => console.log("Reports clicked") },
    { name: "Settings", icon: <SettingsIcon />, onClick: () => console.log("Settings clicked") }
  ];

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
    // Enforce default time limit if set for all questions
    const preparedQuestions = defaultTimeLimit > 0
      ? questions.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
      : questions;
    const payload = { title, questions: preparedQuestions };

    await axios.post(apiUrl("api/quizsets/"), payload, {
      headers: { Authorization: `Token ${token}` },
    });

    alert("Quiz set created!");
    
    // Collapse the quiz creation section and clear the form
    setIsQuizSectionCollapsed(true);
    setTitle("");
    setQuestions([]);
  } catch (e) {
    alert("Save failed.");
  }
};

const createSession = async () => {
  try {
    const token = localStorage.getItem("authToken");

    const r = await axios.post(
      apiUrl("api/create_session/"),
      { quiz_id: 1 },
      { headers: { Authorization: `Token ${token}` } }
    );

    setSessionCode(r.data.code);
  } catch (e) {
    alert("Create session failed.");
  }
};


 useEffect(() => {
  const fetchQuizSets = async () => {
    const token = localStorage.getItem("authToken");
    if (!token) {
      alert("You are not logged in. Please login first.");
      navigate("/admin-login");
      return;
    }

    try {
      const response = await axios.get(apiUrl("api/quizsets/"), {
        headers: { Authorization: `Token ${token}` },
      });
      console.log("Fetched quiz sets:", response.data);
    } catch (err) {
      console.error(err.response?.data || err.message);
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem("authToken");
        alert("Session expired. Please log in again.");
        navigate("/admin-login");
      }
    }
  };

  fetchQuizSets();
}, [navigate]);

  // Generate decorative elements only once when component mounts
  useEffect(() => {
    const generateElements = () => {
      const elements = [];
      
      // Scattered Qs and As (35 elements)
      for (let i = 0; i < 35; i++) {
        elements.push({
          id: `scattered-${i}`,
          type: 'scattered',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 2
        });
      }
      
      // Smaller Qs and As (25 elements)
      for (let i = 0; i < 25; i++) {
        elements.push({
          id: `small-${i}`,
          type: 'small',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 3
        });
      }
      
      // Large accent Qs and As (15 elements)
      for (let i = 0; i < 15; i++) {
        elements.push({
          id: `large-${i}`,
          type: 'large',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 4
        });
      }
      
      // Extra large focal Qs and As (8 elements)
      for (let i = 0; i < 8; i++) {
        elements.push({
          id: `extra-${i}`,
          type: 'extra',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 5
        });
      }
      
      setDecorativeElements(elements);
    };
    
    generateElements();
  }, []);



  return (
         <Box sx={{ 
       minHeight: "100vh",
        background: "var(--admin-bg)",
       position: "relative",
       overflow: "hidden"
     }}>
             {/* Fixed Sidebar */}
        <AdminSidebar />

      {/* Logout Button - Fixed Top Right */}
      <Box
        sx={{
          position: "fixed",
          top: 20,
          right: 20,
          zIndex: 1001
        }}
      >
        <Button
          variant="outlined"
          startIcon={<LogoutIcon />}
          onClick={() => {
            localStorage.removeItem("authToken");
            navigate("/admin-login");
          }}
          sx={{
            borderColor: "#dc3545",
            color: "#dc3545",
            borderRadius: "25px",
            px: 3,
            py: 1.5,
            fontWeight: 600,
            background: "rgba(255, 255, 255, 0.95)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
            "&:hover": {
              borderColor: "#c82333",
              backgroundColor: "#f8d7da",
              transform: "translateY(-2px)",
              boxShadow: "0 6px 16px rgba(0, 0, 0, 0.15)"
            },
            transition: "all 0.3s ease"
          }}
        >
          Logout
        </Button>
      </Box>

             {/* Decorative Background Elements */}  
                               {/* Decorative Qs and As - Using stored positions */}
         {decorativeElements.map((element) => {
           const getStyles = () => {
             switch (element.type) {
               case 'scattered':
                 return {
                   fontSize: "10px",
                   color: "rgba(255,255,255,0.8)",
                   animation: "float 4s ease-in-out infinite"
                 };
               case 'small':
                 return {
                   fontSize: "8px",
                   color: "rgba(255,255,255,0.6)",
                   animation: "float 3s ease-in-out infinite"
                 };
               case 'large':
                 return {
                   fontSize: "14px",
                   color: "rgba(255,255,255,0.7)",
                   animation: "float 5s ease-in-out infinite"
                 };
               case 'extra':
                 return {
                   fontSize: "18px",
                   color: "rgba(255,255,255,0.9)",
                   animation: "float 6s ease-in-out infinite"
                 };
               default:
                 return {};
             }
           };
           
           return (
             <Box
               key={element.id}
               sx={{
                 position: "absolute",
                 top: `${element.top}vh`,
                 left: `${element.left}vw`,
                 fontSize: getStyles().fontSize,
                 fontWeight: "bold",
                 color: getStyles().color,
                 display: "flex",
                 alignItems: "center",
                 justifyContent: "center",
                 animation: getStyles().animation,
                 animationDelay: `${element.animationDelay}s`,
                 zIndex: 0,
                 pointerEvents: "none"
               }}
             >
               {element.letter}
             </Box>
           );
         })}

             <Container 
         maxWidth="lg" 
         sx={{ 
           py: 4, 
           position: "relative", 
           zIndex: 1,
           marginLeft: "auto",
           marginRight: "auto",
           paddingLeft: 6,
           transition: "none"
         }}
       >
        {/* Header Section */}
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "16px"
          }}>
            <div style={{
              width: "80px",
              height: "80px",
              borderRadius: "50%",
              overflow: "hidden",
              marginRight: "16px",
              boxShadow: "0 4px 10px rgba(0,0,0,0.1)"
            }}>
              <img src={logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <div style={{ textAlign: "left" }}>
              <h1 style={{ 
                margin: 0, 
                fontSize: "2rem", 
                fontWeight: "700", 
                fontFamily: "'Montserrat', sans-serif", 
                color: "var(--admin-hero)" 
              }}>
                Quiz Master
              </h1>
              <p style={{ 
                margin: 0, 
                fontSize: "1rem", 
                color: "var(--admin-muted)" 
              }}>
                Office Event
              </p>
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
          {!isQuizSectionCollapsed ? (
            <Card sx={{ 
              maxWidth: 800, 
              width: "100%",
              borderRadius: 3,
              boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
              background: "rgba(255,255,255,0.98)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)"
            }}>
              <CardContent sx={{ p: 4 }}>
                <Typography variant="h5" sx={{ 
                  mb: 3, 
                  color: "#1e3a8a", 
                  fontWeight: 600,
                  textAlign: "center"
                }}>
                  Create New Quiz
                </Typography>
                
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
                    mb: 3,
                    "& .MuiOutlinedInput-root": {
                      borderRadius: 2,
                      "&:hover .MuiOutlinedInput-notchedOutline": {
                        borderColor: "#6a11cb"
                      }
                    }
                  }}
                  required
                />
                
                <Stack direction="row" spacing={2} sx={{ justifyContent: "center" }}>
                  {/* PDF Upload */}
                  <Button
                    component="label"
                    variant="outlined"
                    disabled={uploadingPdf}
                    sx={{
                      borderRadius: "25px",
                      px: 3,
                      py: 1.5,
                      fontWeight: 600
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
                      background: "#3b82f6",
                      borderRadius: "25px",
                      px: 3,
                      py: 1.5,
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)",
                      "&:hover": {
                        background: "#2563eb",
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
                      background: "#10b981",
                      borderRadius: "25px",
                      px: 3,
                      py: 1.5,
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
                      "&:hover": {
                        background: "#059669",
                        transform: "translateY(-2px)",
                        boxShadow: "0 6px 16px rgba(16, 185, 129, 0.4)"
                      },
                      transition: "all 0.3s ease"
                    }}
                  >
                    Save Quiz
                  </Button>
                </Stack>
                {pdfError && (
                  <Typography variant="body2" sx={{ color: "#b91c1c", mt: 1, textAlign: "center" }}>
                    {pdfError}
                  </Typography>
                )}
                {/* Parsed Preview Table (editable) */}
                {parsedPreview.length > 0 && (
                  <Box sx={{ mt: 3 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1, color: "#111827" }}>
                      Parsed Questions Preview (Editable)
                    </Typography>
                    <Box sx={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 2,
                      overflowX: "auto"
                    }}>
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ background: "#f9fafb" }}>
                            <th style={{ textAlign: "left", padding: 12, borderBottom: "1px solid #e5e7eb" }}>Question</th>
                            <th style={{ textAlign: "left", padding: 12, borderBottom: "1px solid #e5e7eb" }}>Choices</th>
                            <th style={{ textAlign: "left", padding: 12, borderBottom: "1px solid #e5e7eb" }}>Timer (s)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {questions.map((q, qi) => (
                            <tr key={qi}>
                              <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6", minWidth: 260 }}>
                                <TextField
                                  fullWidth
                                  value={q.text}
                                  onChange={(e) => updateQuestion(qi, { ...q, text: e.target.value })}
                                  size="small"
                                />
                              </td>
                              <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6" }}>
                                <Stack spacing={1}>
                                  {q.choices.map((c, ci) => (
                                    <Stack key={ci} direction="row" spacing={1} alignItems="center">
                                      <Checkbox
                                        checked={c.is_correct}
                                        onChange={(e) => {
                                          const nc = q.choices.map((x, idx) => idx === ci ? { ...x, is_correct: e.target.checked } : x);
                                          updateQuestion(qi, { ...q, choices: nc });
                                        }}
                                        sx={{ p: 0.5 }}
                                      />
                                      <TextField
                                        value={c.text}
                                        onChange={(e) => {
                                          const nc = q.choices.map((x, idx) => idx === ci ? { ...x, text: e.target.value } : x);
                                          updateQuestion(qi, { ...q, choices: nc });
                                        }}
                                        size="small"
                                        sx={{ flexGrow: 1 }}
                                      />
                                    </Stack>
                                  ))}
                                </Stack>
                              </td>
                              <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6", minWidth: 140 }}>
                                {defaultTimeLimit > 0 ? (
                                  <TextField
                                    value={defaultTimeLimit}
                                    size="small"
                                    InputProps={{ readOnly: true }}
                                    disabled
                                  />
                                ) : (
                                  <TextField
                                    type="number"
                                    value={q.timer_seconds}
                                    size="small"
                                    onChange={(e) => updateQuestion(qi, { ...q, timer_seconds: Number(e.target.value) })}
                                    sx={{ width: 120 }}
                                  />
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Box>
                  </Box>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card sx={{ 
              maxWidth: 800, 
              width: "100%",
              borderRadius: 3,
              boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
              background: "rgba(255,255,255,0.98)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)"
            }}>
              <CardContent sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="h5" sx={{ 
                  mb: 3, 
                  color: "#1e3a8a", 
                  fontWeight: 600
                }}>
                  Quiz Saved Successfully!
                </Typography>
                <Typography variant="body1" sx={{ 
                  mb: 3, 
                  color: "#6b7280"
                }}>
                  Your quiz has been created and saved. Click below to create another quiz.
                </Typography>
                <Button 
                  variant="contained" 
                  startIcon={<AddIcon />} 
                  onClick={() => setIsQuizSectionCollapsed(false)}
                  sx={{
                    background: "#6a11cb",
                    borderRadius: "25px",
                    px: 4,
                    py: 1.5,
                    fontWeight: 600,
                    boxShadow: "0 4px 12px rgba(106, 17, 203, 0.3)",
                    "&:hover": {
                      background: "#5a0bb8",
                      transform: "translateY(-2px)",
                      boxShadow: "0 6px 16px rgba(106, 17, 203, 0.4)"
                    },
                    transition: "all 0.3s ease"
                  }}
                >
                  Create New Quiz
                </Button>
              </CardContent>
            </Card>
          )}
        </Box>

                 {/* Questions Grid */}
         {!isQuizSectionCollapsed && (
           <Box sx={{ 
             display: "grid", 
             gridTemplateColumns: { 
               xs: "1fr", 
               sm: "repeat(2, 1fr)", 
               md: "repeat(3, 1fr)" 
             }, 
             gap: 3,
             width: "100%",
             maxWidth: "100%",
             justifyItems: "stretch"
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
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ 
                    mb: 2, 
                    color: "#1e3a8a", 
                    fontWeight: 600 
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
                          // Store as data URL in question.image (optional field)
                          updateQuestion(i, { ...q, image: reader.result });
                        };
                        reader.readAsDataURL(file);
                      }}
                      style={{ display: "block" }}
                    />

                    {q.image && (
                      <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 2 }}>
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
                      sx={{ mb: 2, width: "150px" }}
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
                      sx={{ mb: 2, width: "150px" }}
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
                        <Stack direction="row" spacing={2} alignItems="center">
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
                            sx={{ flexGrow: 1 }}
                          />
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <Checkbox
                              checked={c.is_correct}
                              onChange={(e) => {
                                const nc = q.choices.map((x, idx) =>
                                  idx === ci ? { ...x, is_correct: e.target.checked } : x
                                );
                                updateQuestion(i, { ...q, choices: nc });
                              }}
                              sx={{ color: "#10b981" }}
                            />
                            <Typography variant="body2" sx={{ color: "#6b7280" }}>
                              Correct
                            </Typography>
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
                            <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 2 }}>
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
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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
         )}

        {/* Session Section */}
        {sessionCode && (
                     <Box sx={{ 
             mt: 6, 
             textAlign: "center",
             background: "rgba(255,255,255,0.95)",
             borderRadius: 3,
             p: 4,
             backdropFilter: "blur(10px)",
             boxShadow: "0 8px 25px rgba(0,0,0,0.2)",
             border: "1px solid rgba(255,255,255,0.3)"
           }}>
            <Typography variant="h5" sx={{ 
              mb: 2, 
              color: "#1e3a8a", 
              fontWeight: 600 
            }}>
              Session Code: <strong>{sessionCode}</strong>
            </Typography>
            
            <Box sx={{ mt: 3, mb: 3 }}>
              <QRCode value={`${window.location.origin}/join?code=${sessionCode}`} size={180} />
            </Box>
            
            <Button
              variant="outlined"
              onClick={() => navigate(`/result/${sessionCode}`)}
              sx={{
                borderColor: "#6a11cb",
                color: "#6a11cb",
                borderRadius: "25px",
                px: 3,
                py: 1.5,
                fontWeight: 600,
                "&:hover": {
                  borderColor: "#5a0bb8",
                  backgroundColor: "rgba(106, 17, 203, 0.1)",
                  transform: "translateY(-2px)"
                },
                transition: "all 0.3s ease"
              }}
            >
              Open Results (Host)
            </Button>
          </Box>
        )}
      </Container>

      {/* Mascot Speech Bubble - Bottom Right */}
      <Box sx={{
        position: "fixed",
        bottom: 20,
        right: 20,
        zIndex: 10
      }}>
        
      </Box>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </Box>
  );
}
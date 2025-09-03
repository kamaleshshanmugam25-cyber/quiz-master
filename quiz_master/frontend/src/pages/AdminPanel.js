import React, { useState, useEffect} from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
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
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import logo from "../assets/logo.png";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";

function emptyChoice() {
  return { text: "", is_correct: false, image: null };
}

export default function AdminPanel() {
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [sessionCode, setSessionCode] = useState(null);
  const navigate = useNavigate();
  const [menuExpanded, setMenuExpanded] = useState(false);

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
      { text: "", timer_seconds: 20, image: null, choices: [emptyChoice(), emptyChoice()] },
    ]);

  const updateQuestion = (i, newQ) => {
    const copy = [...questions];
    copy[i] = newQ;
    setQuestions(copy);
  };

const saveQuiz = async () => {
  try {
    const token = localStorage.getItem("authToken");
    const payload = { title, questions };

    await axios.post("http://localhost:8000/api/quizsets/", payload, {
      headers: { Authorization: `Token ${token}` },
    });

    alert("Quiz set created!");
  } catch (e) {
    alert("Save failed.");
  }
};

const createSession = async () => {
  try {
    const token = localStorage.getItem("authToken");

    const r = await axios.post(
      "http://localhost:8000/api/create_session/",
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
      const response = await axios.get("http://localhost:8000/api/quizsets/", {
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



  return (
    <Box sx={{ 
      minHeight: "100vh",
      background: "linear-gradient(135deg, #f5f5dc, #f0f0e0)",
      position: "relative",
      overflow: "hidden"
    }}>
      {/* Fixed Sidebar */}
      <Box
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          height: "100vh",
          width: menuExpanded ? 280 : 80,
          background: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(10px)",
          borderRight: "1px solid rgba(0, 0, 0, 0.1)",
          boxShadow: "2px 0 10px rgba(0, 0, 0, 0.1)",
          zIndex: 1000,
          transition: "width 0.3s ease",
          overflow: "hidden"
        }}
      >
        {/* Sidebar Header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            padding: "20px 16px",
            borderBottom: "1px solid rgba(0, 0, 0, 0.1)",
            background: "rgba(106, 17, 203, 0.05)"
          }}
        >
          <IconButton
            onClick={() => setMenuExpanded(!menuExpanded)}
            sx={{
              color: "#6a11cb",
              "&:hover": {
                background: "rgba(106, 17, 203, 0.1)"
              }
            }}
          >
            <MenuIcon />
          </IconButton>
          {menuExpanded && (
            <Typography
              variant="h6"
              sx={{
                color: "#6a11cb",
                fontWeight: 600,
                ml: 2,
                whiteSpace: "nowrap"
              }}
            >
              Admin Panel
            </Typography>
          )}
        </Box>
        
        {/* Sidebar Menu Items */}
        <Box
          sx={{
            height: "calc(100vh - 80px)",
            overflowY: "auto",
            overflowX: "hidden"
          }}
        >
          <List sx={{ 
            padding: "16px 0",
            "& .MuiListItem-root": {
              margin: "4px 12px",
              borderRadius: "8px",
              padding: "12px 16px"
            }
          }}>
            {menuItems.map((item, index) => (
              <ListItem
                key={item.name}
                button
                onClick={item.onClick}
                sx={{
                  color: "#6a11cb",
                  transition: "all 0.2s ease",
                  "&:hover": {
                    background: "rgba(106, 17, 203, 0.1)",
                    transform: "translateX(4px)"
                  }
                }}
              >
                <ListItemIcon 
                  sx={{ 
                    color: "#6a11cb", 
                    minWidth: 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                {menuExpanded && (
                  <ListItemText 
                    primary={item.name} 
                    sx={{ 
                      "& .MuiListItemText-primary": {
                        fontWeight: 500,
                        fontSize: "0.95rem"
                      }
                    }}
                  />
                )}
              </ListItem>
            ))}
          </List>
        </Box>
      </Box>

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
      {/* Scattered dots decoration */}
      {[...Array(8)].map((_, i) => (
        <Box
          key={i}
          sx={{
            position: "absolute",
            width: 4,
            height: 4,
            borderRadius: "50%",
            background: "rgba(0,0,0,0.1)",
            top: `${20 + i * 80}px`,
            left: `${100 + i * 120}px`,
            animation: "float 3s ease-in-out infinite",
            animationDelay: `${i * 0.2}s`
          }}
        />
      ))}

      <Container 
        maxWidth="lg" 
        sx={{ 
          py: 4, 
          position: "relative", 
          zIndex: 1,
          marginLeft: 0,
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
                color: "#1d1d1f" 
              }}>
                Quiz Master
              </h1>
              <p style={{ 
                margin: 0, 
                fontSize: "1rem", 
                color: "#555" 
              }}>
                Office Event
              </p>
            </div>
          </div>
        </Box>

        {/* Main Quiz Creation Card */}
        <Card sx={{ 
          maxWidth: 800, 
          mx: "auto", 
          mb: 4,
          borderRadius: 3,
          boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
          background: "rgba(255,255,255,0.95)",
          backdropFilter: "blur(10px)"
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
          </CardContent>
        </Card>

        {/* Questions Grid */}
        <Grid container spacing={3}>
          {questions.map((q, i) => (
            <Grid item xs={12} md={6} key={i}>
              <Card sx={{ 
                borderRadius: 3,
                boxShadow: "0 8px 25px rgba(0,0,0,0.08)",
                background: "rgba(255,255,255,0.9)",
                backdropFilter: "blur(10px)",
                transition: "all 0.3s ease",
                "&:hover": {
                  transform: "translateY(-5px)",
                  boxShadow: "0 12px 35px rgba(0,0,0,0.15)"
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
            </Grid>
          ))}
        </Grid>

        {/* Session Section */}
        {sessionCode && (
          <Box sx={{ 
            mt: 6, 
            textAlign: "center",
            background: "rgba(255,255,255,0.9)",
            borderRadius: 3,
            p: 4,
            backdropFilter: "blur(10px)",
            boxShadow: "0 8px 25px rgba(0,0,0,0.08)"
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
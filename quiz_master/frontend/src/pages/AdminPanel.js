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
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import AssessmentIcon from "@mui/icons-material/Assessment";
import MenuIcon from "@mui/icons-material/Menu";

function emptyChoice() {
  return { text: "", is_correct: false };
}

export default function AdminPanel() {
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [sessionCode, setSessionCode] = useState(null);
  const navigate = useNavigate();
  const [menuExpanded, setMenuExpanded] = useState(false);

  const menuItems = [
    { name: "Dashboard", icon: <DashboardIcon />, onClick: () => console.log("Dashboard clicked") },
    { name: "Quiz Management", icon: <SecurityIcon />, onClick: () => navigate("/admin/quiz-management") },
    { name: "Users", icon: <PeopleIcon />, onClick: () => console.log("Users clicked") },
    { name: "Reports", icon: <AssessmentIcon />, onClick: () => console.log("Reports clicked") },
    { name: "Settings", icon: <SettingsIcon />, onClick: () => console.log("Settings clicked") }
  ];

  const addQuestion = () =>
    setQuestions([
      ...questions,
      { text: "", timer_seconds: 20, choices: [emptyChoice(), emptyChoice()] },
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
        {/* Collapsible Menubar */}
        <Box
          sx={{
            position: "fixed",
            top: 20,
            left: 20,
            zIndex: 1000,
            background: menuExpanded ? "rgba(255, 255, 255, 0.95)" : "transparent",
            backdropFilter: menuExpanded ? "blur(10px)" : "none",
            borderRadius: "12px",
            boxShadow: menuExpanded ? "0 8px 32px rgba(0, 0, 0, 0.1)" : "none",
            transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
            overflow: "hidden",
            width: menuExpanded ? 240 : 60,
            transform: menuExpanded ? "translateX(0) skewX(0deg) scale(1)" : "translateX(0) skewX(0deg) scale(1)",
            transformOrigin: "left center"
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              padding: "8px",
              borderBottom: menuExpanded ? "1px solid rgba(0, 0, 0, 0.1)" : "none",
              background: menuExpanded ? "transparent" : "rgba(255, 255, 255, 0.95)",
              borderRadius: "8px",
              boxShadow: menuExpanded ? "none" : "0 4px 16px rgba(0, 0, 0, 0.1)"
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
                variant="subtitle2"
                sx={{
                  color: "#6a11cb",
                  fontWeight: 600,
                  ml: 1,
                  whiteSpace: "nowrap",
                  opacity: menuExpanded ? 1 : 0,
                  transition: "opacity 0.3s ease"
                }}
              >
                Menu
              </Typography>
            )}
          </Box>
          
          <List sx={{ 
            padding: 0, 
            minWidth: menuExpanded ? 240 : 60,
            transform: menuExpanded ? "translateX(0) skewX(0deg) scale(1)" : "translateX(-100%) skewX(-5deg) scale(0.95)",
            transition: "transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
            transformOrigin: "left center",
            visibility: menuExpanded ? "visible" : "hidden"
          }}>
            {menuItems.map((item, index) => (
              <ListItem
                key={item.name}
                button
                onClick={item.onClick}
                sx={{
                  padding: "12px 16px",
                  color: "#6a11cb",
                  opacity: menuExpanded ? 1 : 0,
                  transform: menuExpanded ? "translateX(0) skewX(0deg) scale(1)" : "translateX(-30px) skewX(-3deg) scale(0.9)",
                  transition: `all 0.4s cubic-bezier(0.4, 0, 0.2, 1) ${index * 0.08}s`,
                  "&:hover": {
                    background: "rgba(106, 17, 203, 0.1)",
                    transform: menuExpanded ? "translateX(8px) skewX(0deg) scale(1.02)" : "translateX(-30px) skewX(-3deg) scale(0.9)"
                  }
                }}
              >
                <ListItemIcon sx={{ color: "#6a11cb", minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText 
                  primary={item.name} 
                  sx={{ 
                    opacity: menuExpanded ? 1 : 0,
                    transition: "opacity 0.4s ease",
                    transitionDelay: `${index * 0.08}s`
                  }}
                />
              </ListItem>
            ))}
          </List>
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

      <Container maxWidth="lg" sx={{ py: 4, position: "relative", zIndex: 1 }}>
        {/* Header Section */}
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", mb: 1 }}>
            <SecurityIcon sx={{ 
              fontSize: "2rem", 
              color: "#1e3a8a", 
              mr: 1,
              background: "#fff",
              borderRadius: "50%",
              padding: 0.5,
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
            }} />
            <Typography variant="h3" sx={{ 
              fontWeight: 700, 
              color: "#1e3a8a",
              textShadow: "0 2px 4px rgba(0,0,0,0.1)"
            }}>
              Quiz Master
            </Typography>
          </Box>
          <Typography variant="h6" sx={{ 
            color: "#374151", 
            fontWeight: 500,
            mb: 3
          }}>
            Office Event
          </Typography>
          
          {/* Navigation Buttons */}
          <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mb: 3 }}>
            <Button 
              variant="outlined" 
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
                "&:hover": {
                  borderColor: "#c82333",
                  backgroundColor: "#f8d7da",
                  transform: "translateY(-2px)"
                },
                transition: "all 0.3s ease"
              }}
            >
              Logout
            </Button>
          </Box>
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
                  />
                  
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
                      <Stack direction="row" spacing={2} key={ci} alignItems="center">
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
                    ))}
                    
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => {
                        const nc = [...q.choices, emptyChoice()];
                        updateQuestion(i, { ...q, choices: nc });
                      }}
                      sx={{ 
                        alignSelf: "flex-start",
                        color: "#6a11cb",
                        fontWeight: 600,
                        "&:hover": {
                          background: "rgba(106, 17, 203, 0.1)"
                        }
                      }}
                    >
                      + Add Choice
                    </Button>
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
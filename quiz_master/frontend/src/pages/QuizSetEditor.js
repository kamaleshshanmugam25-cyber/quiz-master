import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl } from "../config";
import axios from "axios";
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
  ListItemText,
  FormControlLabel,
  Switch
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import DeleteIcon from "@mui/icons-material/Delete";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AdminSidebar from "../components/AdminSidebar";

function emptyChoice() {
  return { text: "", is_correct: false };
}

export default function QuizSetEditor() {
  const { quizSetId } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const token = localStorage.getItem("authToken");

  // Global default time limit from Admin Settings
  const defaultTimeLimit = useMemo(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("adminSettings") || "{}");
      const value = Number(stored?.timeLimit);
      return Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    const loadQuizSet = async () => {
      try {
        const response = await axios.get(apiUrl(`api/quizsets/${quizSetId}/`), {
          headers: { Authorization: `Token ${token}` }
        });
        
        setTitle(response.data.title);
        const loadedQs = response.data.questions || [];
        
        // Normalize questions: if default time limit exists and question doesn't have timer_seconds, use default
        const normalized = loadedQs.map(q => ({
          ...q,
          timer_seconds: q.timer_seconds || (defaultTimeLimit > 0 ? defaultTimeLimit : 20),
          useDefaultTimer: defaultTimeLimit > 0 && !q.timer_seconds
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

    if (quizSetId) {
      loadQuizSet();
    }
  }, [quizSetId, token, navigate, defaultTimeLimit]);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      { 
        text: "", 
        timer_seconds: defaultTimeLimit > 0 ? defaultTimeLimit : 20, 
        useDefaultTimer: defaultTimeLimit > 0,
        image: null, 
        choices: [emptyChoice(), emptyChoice()] 
      },
    ]);
  };

  const updateQuestion = (i, newQ) => {
    const copy = [...questions];
    copy[i] = newQ;
    setQuestions(copy);
  };

  const removeQuestion = (index) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const addChoice = (questionIndex) => {
    const copy = [...questions];
    copy[questionIndex].choices.push(emptyChoice());
    setQuestions(copy);
  };

  const updateChoice = (questionIndex, choiceIndex, newChoice) => {
    const copy = [...questions];
    copy[questionIndex].choices[choiceIndex] = newChoice;
    setQuestions(copy);
  };

  const removeChoice = (questionIndex, choiceIndex) => {
    const copy = [...questions];
    copy[questionIndex].choices.splice(choiceIndex, 1);
    setQuestions(copy);
  };

  const handleTimerToggle = (questionIndex, useDefault) => {
    const question = questions[questionIndex];
    if (useDefault && defaultTimeLimit > 0) {
      // Switch to using default timer
      updateQuestion(questionIndex, {
        ...question,
        useDefaultTimer: true,
        timer_seconds: defaultTimeLimit
      });
    } else {
      // Switch to custom timer, keep current value or set to 20 if not present
      updateQuestion(questionIndex, {
        ...question,
        useDefaultTimer: false,
        timer_seconds: question.timer_seconds || 20
      });
    }
  };

  const handleCustomTimerChange = (questionIndex, seconds) => {
    const question = questions[questionIndex];
    updateQuestion(questionIndex, {
      ...question,
      timer_seconds: Math.max(5, Math.min(300, parseInt(seconds) || 20))
    });
  };

  const saveQuizSet = async () => {
    if (!title.trim()) {
      alert("Please enter a title for the quiz set");
      return;
    }

    if (questions.length === 0) {
      alert("Please add at least one question");
      return;
    }

    // Validate questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        alert(`Please enter text for question ${i + 1}`);
        return;
      }
      if (q.choices.length < 2) {
        alert(`Question ${i + 1} must have at least 2 choices`);
        return;
      }
      if (!q.choices.some(c => c.is_correct)) {
        alert(`Question ${i + 1} must have at least one correct answer`);
        return;
      }
    }

    setSaving(true);
    try {
      // Prepare questions for API - remove useDefaultTimer field and use appropriate timer value
      const preparedQuestions = questions.map(q => {
        const { useDefaultTimer, ...questionData } = q;
        return questionData;
      });

      const payload = { title, questions: preparedQuestions };
      await axios.put(apiUrl(`api/quizsets/${quizSetId}/`), payload, {
        headers: { Authorization: `Token ${token}` }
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
    if (!window.confirm("Are you sure you want to delete this quiz set? This action cannot be undone.")) {
      return;
    }

    try {
      await axios.delete(apiUrl(`api/quizsets/${quizSetId}/`), {
        headers: { Authorization: `Token ${token}` }
      });

      alert("Quiz set deleted successfully!");
      navigate("/admin/library");
    } catch (error) {
      console.error("Failed to delete quiz set:", error);
      alert("Failed to delete quiz set");
    }
  };

  if (loading) {
    return (
      <Box sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)"
      }}>
        <Box sx={{
          background: "#fff",
          padding: { xs: 3, md: 5 },
          borderRadius: 3,
          textAlign: "center"
        }}>
          <h2 style={{ fontSize: "clamp(1.25rem, 4vw, 1.5rem)" }}>
            Loading Quiz Set...
          </h2>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{
      display: "flex",
      height: "100vh",
      background: "var(--admin-bg)",
      overflow: "auto",
    }}>

      {/* Fixed Sidebar */}
      <Box sx={{
        position: "fixed",
        left: 0,
        top: 0,
        height: "100vh",
        zIndex: 1000,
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
        position: "relative",
        transition: "margin-left 0.3s ease"
      }}>
        <Container 
          maxWidth="xl" 
          sx={{ 
            py: { xs: 2, sm: 3, md: 4 },
            px: { xs: 2, sm: 3, md: 4 }
          }}
        >
          {/* Header */}
          <Box sx={{ mb: { xs: 3, md: 4 } }}>
            <Button
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate("/admin/library")}
              sx={{
                color: "var(--admin-link)",
                mb: 2,
                fontSize: "clamp(0.875rem, 2vw, 1rem)",
                "&:hover": {
                  backgroundColor: "rgba(255,255,255,0.1)"
                }
              }}
            >
              Back to Library
            </Button>
            
            <Typography 
              variant="h4" 
              sx={{ 
                color: "var(--admin-heading)", 
                mb: 2,
                fontSize: "clamp(1.5rem, 5vw, 2rem)",
                fontWeight: 600
              }}
            >
              Edit Quiz Set
            </Typography>
          </Box>

          {/* Title Card */}
          <Card sx={{ mb: { xs: 2, md: 3 }, borderRadius: { xs: 2, md: 3 } }}>
            <CardContent sx={{ p: { xs: 2, sm: 3, md: 3 } }}>
              <Typography 
                variant="h6" 
                sx={{ 
                  mb: 2,
                  fontSize: "clamp(1rem, 3vw, 1.25rem)"
                }}
              >
                Quiz Set Title
              </Typography>
              <TextField
                fullWidth
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter quiz set title"
                variant="outlined"
                sx={{ 
                  mb: 2,
                  '& .MuiInputBase-input': {
                    fontSize: "clamp(0.875rem, 2vw, 1rem)"
                  }
                }}
              />
            </CardContent>
          </Card>

          {/* Questions Card */}
          <Card sx={{ mb: { xs: 2, md: 3 }, borderRadius: { xs: 2, md: 3 } }}>
            <CardContent sx={{ p: { xs: 2, sm: 3, md: 3 } }}>
              <Box sx={{ 
                display: "flex", 
                flexDirection: { xs: "column", sm: "row" },
                justifyContent: "space-between", 
                alignItems: { xs: "flex-start", sm: "center" }, 
                mb: { xs: 2, md: 3 },
                gap: 2
              }}>
                <Typography 
                  variant="h6"
                  sx={{ fontSize: "clamp(1rem, 3vw, 1.25rem)" }}
                >
                  Questions ({questions.length})
                </Typography>
                <Button
                  startIcon={<AddIcon />}
                  onClick={addQuestion}
                  variant="contained"
                  fullWidth={false}
                  style={{
                    background: "linear-gradient(90deg, #3B82F6 0%, #1E3A8A 100%)",
                    color: "#fff",
                    padding: "12px 24px",
                    borderRadius: 10,
                    border: "none",
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: "0 6px 16px rgba(30, 58, 138, 0.25)",
                    transition: "transform 0.15s ease",
                    fontSize: "clamp(0.875rem, 2vw, 1rem)",
                    width: "100%",
                    maxWidth: "200px"
                  }}
                >
                  Add Question
                </Button>
              </Box>

              {questions.length === 0 ? (
                <Box sx={{
                  textAlign: "center",
                  py: { xs: 3, md: 5 },
                  color: "#6b7280"
                }}>
                  <Typography sx={{ fontSize: "clamp(0.875rem, 2vw, 1rem)" }}>
                    No questions yet. Click "Add Question" to get started.
                  </Typography>
                </Box>
              ) : (
                questions.map((question, questionIndex) => (
                  <Card 
                    key={questionIndex} 
                    sx={{ 
                      mb: { xs: 2, md: 2.5 }, 
                      border: "1px solid #e0e0e0",
                      borderRadius: { xs: 2, md: 2 }
                    }}
                  >
                    <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                      <Box sx={{ 
                        display: "flex", 
                        justifyContent: "space-between", 
                        alignItems: "flex-start", 
                        mb: 2,
                        flexWrap: "wrap",
                        gap: 1
                      }}>
                        <Typography 
                          variant="h6" 
                          sx={{ 
                            flex: 1,
                            fontSize: "clamp(1rem, 3vw, 1.125rem)"
                          }}
                        >
                          Question {questionIndex + 1}
                        </Typography>
                        <IconButton
                          onClick={() => removeQuestion(questionIndex)}
                          color="error"
                          size="small"
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Box>

                      <TextField
                        fullWidth
                        value={question.text}
                        onChange={(e) => updateQuestion(questionIndex, { ...question, text: e.target.value })}
                        placeholder="Enter question text"
                        variant="outlined"
                        multiline
                        rows={2}
                        sx={{ 
                          mb: 2,
                          '& .MuiInputBase-input': {
                            fontSize: "clamp(0.875rem, 2vw, 1rem)"
                          }
                        }}
                      />

                      {/* Optional Image Upload */}
                      <Box sx={{ mb: 2 }}>
                        <Typography 
                          variant="body2" 
                          sx={{ 
                            color: "#6B7280", 
                            mb: 1, 
                            fontWeight: 600,
                            fontSize: "clamp(0.75rem, 2vw, 0.875rem)"
                          }}
                        >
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
                              updateQuestion(questionIndex, { ...question, image: reader.result });
                            };
                            reader.readAsDataURL(file);
                          }}
                          style={{ fontSize: "clamp(0.75rem, 2vw, 0.875rem)" }}
                        />
                        {question.image && (
                          <Box sx={{ 
                            mt: 1, 
                            display: "flex", 
                            alignItems: "center", 
                            gap: 1,
                            flexWrap: "wrap"
                          }}>
                            <img
                              src={question.image}
                              alt="Question preview"
                              style={{ 
                                maxWidth: "100%", 
                                width: "160px",
                                maxHeight: 100, 
                                borderRadius: 8, 
                                border: "1px solid #e0e0e0", 
                                objectFit: "cover" 
                              }}
                            />
                            <Button 
                              size="small" 
                              variant="outlined" 
                              color="error" 
                              onClick={() => updateQuestion(questionIndex, { ...question, image: null })}
                              sx={{ fontSize: "clamp(0.75rem, 2vw, 0.875rem)" }}
                            >
                              Remove
                            </Button>
                          </Box>
                        )}
                      </Box>

                      {/* Timer Settings */}
                      <Box sx={{ mb: 2 }}>
                        <Typography 
                          variant="subtitle1" 
                          sx={{ 
                            mb: 1,
                            fontSize: "clamp(0.875rem, 2vw, 1rem)",
                            fontWeight: 600
                          }}
                        >
                          Timer Settings
                        </Typography>
                        
                        {defaultTimeLimit > 0 ? (
                          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <FormControlLabel
                              control={
                                <Switch
                                  checked={question.useDefaultTimer !== false}
                                  onChange={(e) => handleTimerToggle(questionIndex, e.target.checked)}
                                  color="primary"
                                />
                              }
                              label={
                                <Typography sx={{ fontSize: "clamp(0.875rem, 2vw, 1rem)" }}>
                                  Use admin default timer ({defaultTimeLimit} seconds)
                                </Typography>
                              }
                            />
                            
                            {question.useDefaultTimer !== false ? (
                              <TextField
                                type="number"
                                value={defaultTimeLimit}
                                label="Timer (seconds)"
                                variant="outlined"
                                InputProps={{ readOnly: true }}
                                disabled
                                helperText="Using admin default time limit"
                                sx={{ 
                                  width: "100%",
                                  maxWidth: "200px",
                                  '& .MuiInputBase-input': {
                                    fontSize: "clamp(0.875rem, 2vw, 1rem)"
                                  }
                                }}
                              />
                            ) : (
                              <TextField
                                type="number"
                                value={question.timer_seconds}
                                onChange={(e) => handleCustomTimerChange(questionIndex, e.target.value)}
                                label="Custom Timer (seconds)"
                                variant="outlined"
                                inputProps={{ min: 5, max: 300 }}
                                helperText="Set custom time (5-300 seconds)"
                                sx={{ 
                                  width: "100%",
                                  maxWidth: "200px",
                                  '& .MuiInputBase-input': {
                                    fontSize: "clamp(0.875rem, 2vw, 1rem)"
                                  }
                                }}
                              />
                            )}
                          </Box>
                        ) : (
                          <TextField
                            type="number"
                            value={question.timer_seconds}
                            onChange={(e) => handleCustomTimerChange(questionIndex, e.target.value)}
                            label="Timer (seconds)"
                            variant="outlined"
                            inputProps={{ min: 5, max: 300 }}
                            helperText="Set time limit (5-300 seconds)"
                            sx={{ 
                              width: "100%",
                              maxWidth: "200px",
                              '& .MuiInputBase-input': {
                                fontSize: "clamp(0.875rem, 2vw, 1rem)"
                              }
                            }}
                          />
                        )}
                      </Box>

                      <Typography 
                        variant="subtitle1" 
                        sx={{ 
                          mb: 1,
                          fontSize: "clamp(0.875rem, 2vw, 1rem)",
                          fontWeight: 600
                        }}
                      >
                        Choices ({question.choices.length})
                      </Typography>

                      {question.choices.map((choice, choiceIndex) => (
                        <Box 
                          key={choiceIndex} 
                          sx={{ 
                            mb: 2,
                            p: { xs: 1.5, sm: 2 },
                            border: "1px solid #e5e7eb",
                            borderRadius: 2,
                            backgroundColor: choice.is_correct ? "#f0fdf4" : "#fff"
                          }}
                        >
                          <Box sx={{ 
                            display: "flex", 
                            alignItems: "flex-start", 
                            gap: 1,
                            flexWrap: { xs: "wrap", sm: "nowrap" }
                          }}>
                            <input
                              type="radio"
                              name={`question-${questionIndex}`}
                              checked={choice.is_correct}
                              onChange={() => {
                                const updatedChoices = question.choices.map((c, i) => ({
                                  ...c,
                                  is_correct: i === choiceIndex,
                                }));
                                updateQuestion(questionIndex, { 
                                  ...question, 
                                  choices: updatedChoices 
                                });
                              }}
                              style={{ 
                                marginTop: 12,
                                accentColor: "#10b981",
                                width: 18,
                                height: 18,
                                cursor: "pointer",
                                flexShrink: 0
                              }}
                            />
                            <TextField
                              fullWidth
                              value={choice.text}
                              onChange={(e) => updateChoice(questionIndex, choiceIndex, { 
                                ...choice, 
                                text: e.target.value 
                              })}
                              placeholder={`Choice ${choiceIndex + 1}`}
                              variant="outlined"
                              size="small"
                              sx={{
                                flex: 1,
                                minWidth: { xs: "100%", sm: "200px" },
                                '& .MuiInputBase-input': {
                                  fontSize: "clamp(0.875rem, 2vw, 1rem)"
                                }
                              }}
                            />
                            <IconButton
                              onClick={() => removeChoice(questionIndex, choiceIndex)}
                              color="error"
                              size="small"
                              disabled={question.choices.length <= 2}
                              sx={{ flexShrink: 0 }}
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Box>

                          {/* Choice Image Upload (optional) */}
                          <Box sx={{ mt: 1.5, ml: { xs: 0, sm: 3 } }}>
                            <Typography 
                              variant="body2" 
                              sx={{ 
                                color: "#6B7280", 
                                mb: 0.5,
                                fontSize: "clamp(0.75rem, 2vw, 0.875rem)"
                              }}
                            >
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
                                  updateChoice(questionIndex, choiceIndex, { 
                                    ...choice, 
                                    image: reader.result 
                                  });
                                };
                                reader.readAsDataURL(file);
                              }}
                              style={{ fontSize: "clamp(0.75rem, 2vw, 0.875rem)" }}
                            />
                            {choice.image && (
                              <Box sx={{ 
                                mt: 1, 
                                display: "flex", 
                                alignItems: "center", 
                                gap: 1,
                                flexWrap: "wrap"
                              }}>
                                <img
                                  src={choice.image}
                                  alt={`Choice ${choiceIndex + 1} preview`}
                                  style={{ 
                                    width: "100%",
                                    maxWidth: "120px",
                                    height: "auto",
                                    maxHeight: 80,
                                    objectFit: "cover", 
                                    borderRadius: 4, 
                                    border: "1px solid #e0e0e0" 
                                  }}
                                />
                                <Button 
                                  size="small" 
                                  variant="outlined" 
                                  color="error" 
                                  onClick={() => updateChoice(questionIndex, choiceIndex, { 
                                    ...choice, 
                                    image: null 
                                  })}
                                  sx={{ fontSize: "clamp(0.75rem, 2vw, 0.875rem)" }}
                                >
                                  Remove
                                </Button>
                              </Box>
                            )}
                          </Box>
                        </Box>
                      ))}

                      <Button
                        startIcon={<AddIcon />}
                        onClick={() => addChoice(questionIndex)}
                        variant="outlined"
                        size="small"
                        sx={{ 
                          mt: 1,
                          fontSize: "clamp(0.75rem, 2vw, 0.875rem)",
                          width: { xs: "100%", sm: "auto" }
                        }}
                      >
                        Add Choice
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <Box sx={{ 
            display: "flex", 
            flexDirection: { xs: "column", sm: "row" },
            gap: 2, 
            justifyContent: "center",
            mb: 4
          }}>
            <Button
              startIcon={<SaveIcon />}
              onClick={saveQuizSet}
              disabled={saving}
              variant="contained"
              size="large"
              sx={{
                backgroundColor: "#4caf50",
                fontSize: "clamp(0.875rem, 2vw, 1rem)",
                px: { xs: 3, md: 4 },
                py: { xs: 1.5, md: 2 },
                width: { xs: "100%", sm: "auto" },
                minWidth: { sm: "180px" },
                "&:hover": { backgroundColor: "#45a049" },
                "&:disabled": { 
                  backgroundColor: "#a5d6a7",
                  color: "#fff"
                }
              }}
            >
              {saving ? "Saving..." : "Save Changes"}
            </Button>

            <Button
              startIcon={<DeleteIcon />}
              onClick={deleteQuizSet}
              variant="contained"
              size="large"
              sx={{
                backgroundColor: "#f44336",
                fontSize: "clamp(0.875rem, 2vw, 1rem)",
                px: { xs: 3, md: 4 },
                py: { xs: 1.5, md: 2 },
                width: { xs: "100%", sm: "auto" },
                minWidth: { sm: "180px" },
                "&:hover": { backgroundColor: "#d32f2f" }
              }}
            >
              Delete Quiz Set
            </Button>
          </Box>

          {/* Help Text */}
          <Box sx={{
            background: "rgba(255, 255, 255, 0.95)",
            borderRadius: { xs: 2, md: 3 },
            padding: { xs: 2, sm: 3 },
            border: "1px solid rgba(255, 255, 255, 0.3)",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)"
          }}>
            <Typography 
              variant="h6" 
              sx={{ 
                mb: 1.5,
                color: "#1e3a8a",
                fontSize: "clamp(1rem, 3vw, 1.125rem)"
              }}
            >
              💡 Editing Tips
            </Typography>
            <ul style={{ 
              margin: 0, 
              paddingLeft: 20, 
              color: "#374151",
              fontSize: "clamp(0.875rem, 2vw, 0.875rem)",
              lineHeight: 1.6
            }}>
              <li style={{ marginBottom: 8 }}>
                Click the radio button next to a choice to mark it as correct
              </li>
              <li style={{ marginBottom: 8 }}>
                Each question must have at least 2 choices and one correct answer
              </li>
              <li style={{ marginBottom: 8 }}>
                You can add images to both questions and choices for visual quizzes
              </li>
              <li style={{ marginBottom: 8 }}>
                {defaultTimeLimit > 0 
                  ? `Toggle between admin default timer (${defaultTimeLimit} seconds) and custom timer per question`
                  : "Timer can be set individually per question (5-300 seconds)"
                }
              </li>
              <li>
                Changes are saved only when you click "Save Changes"
              </li>
            </ul>
          </Box>
        </Container>
      </Box>
      
    </Box>
  );
}
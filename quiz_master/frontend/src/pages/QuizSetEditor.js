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
  ListItemText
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
        // If default is set, enforce it on load for display/editing
        const normalized = defaultTimeLimit > 0
          ? loadedQs.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
          : loadedQs;
        setQuestions(normalized);
      } catch (error) {
        console.error("Failed to load quiz set:", error);
        alert("Failed to load quiz set");
        navigate("/admin/quiz-management");
      } finally {
        setLoading(false);
      }
    };

    if (quizSetId) {
      loadQuizSet();
    }
  }, [quizSetId, token, navigate]);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      { text: "", timer_seconds: defaultTimeLimit > 0 ? defaultTimeLimit : 20, image: null, choices: [emptyChoice(), emptyChoice()] },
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
      // Enforce default time limit across all questions if set
      const preparedQuestions = defaultTimeLimit > 0
        ? questions.map(q => ({ ...q, timer_seconds: defaultTimeLimit }))
        : questions;
      const payload = { title, questions: preparedQuestions };
      await axios.put(apiUrl(`api/quizsets/${quizSetId}/`), payload, {
        headers: { Authorization: `Token ${token}` }
      });

      alert("Quiz set updated successfully!");
      navigate("/admin/quiz-management");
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
      navigate("/admin/quiz-management");
    } catch (error) {
      console.error("Failed to delete quiz set:", error);
      alert("Failed to delete quiz set");
    }
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)"
      }}>
        <div style={{
          background: "#fff",
          padding: 40,
          borderRadius: 12,
          textAlign: "center"
        }}>
          <h2>Loading Quiz Set...</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20
    }}>
      <AdminSidebar />
      <Container maxWidth="lg">
        <Box sx={{ mb: 4 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate("/admin/quiz-management")}
            sx={{
              color: "#fff",
              mb: 2,
              "&:hover": {
                backgroundColor: "rgba(255,255,255,0.1)"
              }
            }}
          >
            Back to Quiz Management
          </Button>
          
          <Typography variant="h4" sx={{ color: "#fff", mb: 2 }}>
            Edit Quiz Set
          </Typography>
        </Box>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Quiz Set Title
            </Typography>
            <TextField
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter quiz set title"
              variant="outlined"
              sx={{ mb: 2 }}
            />
          </CardContent>
        </Card>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
              <Typography variant="h6">
                Questions ({questions.length})
              </Typography>
              <Button
                startIcon={<AddIcon />}
                onClick={addQuestion}
                variant="contained"
                sx={{
                  backgroundColor: "#6a11cb",
                  "&:hover": { backgroundColor: "#4a0fa8" }
                }}
              >
                Add Question
              </Button>
            </Box>

            {questions.map((question, questionIndex) => (
              <Card key={questionIndex} sx={{ mb: 2, border: "1px solid #e0e0e0" }}>
                <CardContent>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}>
                    <Typography variant="h6" sx={{ flex: 1 }}>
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
                    sx={{ mb: 2 }}
                  />

                  {/* Optional Image Upload */}
                  <div style={{ marginBottom: 16 }}>
                    <Typography variant="body2" sx={{ color: "#6B7280", mb: 1, fontWeight: 600 }}>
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
                    />
                    {question.image && (
                      <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                        <img
                          src={question.image}
                          alt="Question preview"
                          style={{ maxWidth: 160, maxHeight: 100, borderRadius: 8, border: "1px solid #e0e0e0", objectFit: "cover" }}
                        />
                        <Button size="small" variant="outlined" color="error" onClick={() => updateQuestion(questionIndex, { ...question, image: null })}>
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>

                  {defaultTimeLimit > 0 ? (
                    <TextField
                      type="number"
                      value={defaultTimeLimit}
                      label="Timer (seconds)"
                      variant="outlined"
                      InputProps={{ readOnly: true }}
                      disabled
                      helperText="Using admin default time limit"
                      sx={{ mb: 2, width: 200 }}
                    />
                  ) : (
                    <TextField
                      type="number"
                      value={question.timer_seconds}
                      onChange={(e) => updateQuestion(questionIndex, { ...question, timer_seconds: parseInt(e.target.value) || 20 })}
                      label="Timer (seconds)"
                      variant="outlined"
                      sx={{ mb: 2, width: 200 }}
                    />
                  )}

                  <Typography variant="subtitle1" sx={{ mb: 1 }}>
                    Choices ({question.choices.length})
                  </Typography>

                  {question.choices.map((choice, choiceIndex) => (
                    <Box key={choiceIndex} sx={{ display: "flex", alignItems: "center", mb: 1, gap: 1 }}>
                      <Checkbox
                        checked={choice.is_correct}
                        onChange={(e) => updateChoice(questionIndex, choiceIndex, { ...choice, is_correct: e.target.checked })}
                        color="primary"
                      />
                      <TextField
                        fullWidth
                        value={choice.text}
                        onChange={(e) => updateChoice(questionIndex, choiceIndex, { ...choice, text: e.target.value })}
                        placeholder={`Choice ${choiceIndex + 1}`}
                        variant="outlined"
                        size="small"
                      />
                      {/* Choice Image Upload (optional) */}
                      <div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files && e.target.files[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              updateChoice(questionIndex, choiceIndex, { ...choice, image: reader.result });
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                        {choice.image && (
                          <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                            <img
                              src={choice.image}
                              alt={`Choice ${choiceIndex + 1} preview`}
                              style={{ width: 48, height: 32, objectFit: "cover", borderRadius: 4, border: "1px solid #e0e0e0" }}
                            />
                            <Button size="small" variant="outlined" color="error" onClick={() => updateChoice(questionIndex, choiceIndex, { ...choice, image: null })}>
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                      <IconButton
                        onClick={() => removeChoice(questionIndex, choiceIndex)}
                        color="error"
                        size="small"
                        disabled={question.choices.length <= 2}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Box>
                  ))}

                  <Button
                    startIcon={<AddIcon />}
                    onClick={() => addChoice(questionIndex)}
                    variant="outlined"
                    size="small"
                    sx={{ mt: 1 }}
                  >
                    Add Choice
                  </Button>
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>

        <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
          <Button
            startIcon={<SaveIcon />}
            onClick={saveQuizSet}
            disabled={saving}
            variant="contained"
            size="large"
            sx={{
              backgroundColor: "#4caf50",
              "&:hover": { backgroundColor: "#45a049" }
            }}
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>

          <Button
            onClick={deleteQuizSet}
            variant="contained"
            size="large"
            sx={{
              backgroundColor: "#f44336",
              "&:hover": { backgroundColor: "#d32f2f" }
            }}
          >
            Delete Quiz Set
          </Button>
        </Box>
      </Container>
    </div>
  );
}
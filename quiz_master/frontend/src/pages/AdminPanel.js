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
  Stack
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";

function emptyChoice() {
  return { text: "", is_correct: false };
}

export default function AdminPanel() {
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [sessionCode, setSessionCode] = useState(null);
  const navigate = useNavigate();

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
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{display:"flex",justifyContent:"space-between",alignItems:"center",mb:2}}>
        <Typography variant="h4" gutterBottom sx={{mb:0}}>
          Quiz Master — Admin Panel
        </Typography>
        <Button 
          variant="contained" 
          onClick={()=>navigate("/admin/quiz-management")}
          sx={{
            background: "#6a11cb",
            "&:hover": {
              background: "#5a0bb8"
            }
          }}
        >
          Quiz Management
        </Button>
      </Box>

      <Box sx={{ mb: 3 }}>
        <TextField
          fullWidth
          label="Quiz Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          sx={{ mb: 2 }}
        />
        <Stack direction="row" spacing={2}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={addQuestion}>
            Add Question
          </Button>
          <Button variant="outlined" startIcon={<SaveIcon />} onClick={saveQuiz}>
            Save Quiz
          </Button>
        </Stack>
      </Box>

      <Grid container spacing={2}>
        {questions.map((q, i) => (
          <Grid item xs={12} key={i}>
            <Card variant="outlined">
              <CardContent>
                <TextField
                  fullWidth
                  label={`Question ${i + 1}`}
                  value={q.text}
                  onChange={(e) => updateQuestion(i, { ...q, text: e.target.value })}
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
                  sx={{ mb: 2, width: "150px" }}
                />
                <Typography variant="subtitle1">Choices:</Typography>
                <Stack spacing={1} sx={{ mb: 1 }}>
                  {q.choices.map((c, ci) => (
                    <Stack direction="row" spacing={1} key={ci} alignItems="center">
                      <TextField
                        label={`Choice ${ci + 1}`}
                        value={c.text}
                        onChange={(e) => {
                          const nc = q.choices.map((x, idx) =>
                            idx === ci ? { ...x, text: e.target.value } : x
                          );
                          updateQuestion(i, { ...q, choices: nc });
                        }}
                        sx={{ flexGrow: 1 }}
                      />
                      <Checkbox
                        checked={c.is_correct}
                        onChange={(e) => {
                          const nc = q.choices.map((x, idx) =>
                            idx === ci ? { ...x, is_correct: e.target.checked } : x
                          );
                          updateQuestion(i, { ...q, choices: nc });
                        }}
                      />
                      Correct
                    </Stack>
                  ))}
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => {
                      const nc = [...q.choices, emptyChoice()];
                      updateQuestion(i, { ...q, choices: nc });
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

      <Box sx={{ mt: 4 }}>
        <Button variant="contained" onClick={createSession}>
          Create Session (Generate QR)
        </Button>

        {sessionCode && (
          <Box sx={{ mt: 2, textAlign: "center" }}>
            <Typography variant="h6">
              Session Code: <strong>{sessionCode}</strong>
            </Typography>
            <Box sx={{ mt: 2, mb: 2 }}>
              <QRCode value={`${window.location.origin}/join?code=${sessionCode}`} size={180} />
            </Box>
            <Button
              variant="outlined"
              onClick={() => navigate(`/result/${sessionCode}`)}
            >
              Open Results (Host)
            </Button>
          </Box>
        )}
      </Box>
    </Container>
  );
}

import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";

export default function AnswerPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [phase, setPhase] = useState("waiting"); // waiting, question, reveal, scoreboard
  const [counts, setCounts] = useState({});
  const [participants, setParticipants] = useState([]);
  const [ws, setWs] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const timerRef = useRef(null);
  const playerName = localStorage.getItem("playerName");

  useEffect(() => {
    const connectWebSocket = () => {
      const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
      const websocket = new WebSocket(wsUrl);

      websocket.onopen = () => {
        console.log("WebSocket connected");
        // Join the session
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName
        }));
      };

      websocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
      if (data.type === 'question') {
          setCurrentQuestion(data.question);
          setTimeLeft(data.expires_in);
          setPhase("question");
          setSelectedChoice(null);
        setAnswered(false);
          setStartTime(Date.now());
          setCounts({});
        } else if (data.type === 'question_closed') {
          setPhase("reveal");
          setCounts(data.counts);
          // Show correct answer for 5 seconds
          setTimeout(() => {
            setPhase("scoreboard");
            // Show scoreboard for 10 seconds
            setTimeout(() => {
              setPhase("waiting");
            }, 10000);
          }, 5000);
      } else if (data.type === 'graph_update') {
          setCounts(data.counts);
        } else if (data.type === 'quiz_ended') {
          navigate(`/result/${sessionCode}`);
        }
      };

      websocket.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      websocket.onclose = () => {
        console.log("WebSocket disconnected");
        setTimeout(connectWebSocket, 3000);
      };

      setWs(websocket);
    };

    connectWebSocket();

    return () => {
      if (ws) {
        ws.close();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [sessionCode, playerName, navigate]);

  useEffect(() => {
    if (phase === "question" && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [phase, timeLeft]);

  const handleAnswer = (choiceId) => {
    if (answered || phase !== "question") return;
    
    setSelectedChoice(choiceId);
    setAnswered(true);
    
    const responseTime = Date.now() - startTime;
    
    if (ws) {
      ws.send(JSON.stringify({
      action: 'answer',
        username: playerName,
        question_id: currentQuestion.id,
        selected_choice_id: choiceId,
        response_time_ms: responseTime
      }));
    }
  };

  const getCorrectChoice = () => {
    if (!currentQuestion) return null;
    return currentQuestion.choices.find(choice => choice.is_correct);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (phase === "waiting") {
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
          textAlign: "center",
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
        }}>
          <h2 style={{ margin: "0 0 16px 0", color: "#333" }}>Waiting for Question</h2>
          <p style={{ margin: 0, color: "#666" }}>
            The host will broadcast the next question shortly...
          </p>
        </div>
      </div>
    );
  }

  if (phase === "question" && currentQuestion) {
  return (
      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        padding: 20
      }}>
        <div style={{
          maxWidth: 800,
          margin: "0 auto",
          background: "#fff",
          borderRadius: 12,
          padding: 32,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
        }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24
          }}>
            <h1 style={{ margin: 0, color: "#333" }}>Question</h1>
            <div style={{
              background: timeLeft <= 10 ? "#ff4757" : "#4caf50",
              color: "#fff",
              padding: "12px 20px",
              borderRadius: 8,
              fontWeight: 600,
              fontSize: 18
            }}>
              {formatTime(timeLeft)}
            </div>
          </div>

          <div style={{
            background: "#f8f9ff",
            border: "2px solid #e0e0e0",
            borderRadius: 12,
            padding: 24,
            marginBottom: 24
          }}>
            <h2 style={{ margin: "0 0 20px 0", color: "#333", fontSize: 20 }}>
              {currentQuestion.text}
            </h2>

            <div style={{ display: "grid", gap: 12 }}>
              {currentQuestion.choices.map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => handleAnswer(choice.id)}
                  disabled={answered}
                  style={{
                    padding: "16px 20px",
                    borderRadius: 8,
                    border: "2px solid #e0e0e0",
                    background: answered && selectedChoice === choice.id ? "#6a11cb" : "#fff",
                    color: answered && selectedChoice === choice.id ? "#fff" : "#333",
                    fontWeight: 600,
                    cursor: answered ? "default" : "pointer",
                    textAlign: "left",
                    fontSize: 16,
                    transition: "all 0.2s ease"
                  }}
                >
                  {choice.text}
          </button>
        ))}
      </div>
          </div>

          {answered && (
            <div style={{
              background: "#f1f8e9",
              border: "2px solid #4caf50",
              borderRadius: 8,
              padding: 16,
              textAlign: "center"
            }}>
              <p style={{ margin: 0, color: "#4caf50", fontWeight: 600 }}>
                Answer submitted! Waiting for other participants...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === "reveal" && currentQuestion) {
    const correctChoice = getCorrectChoice();
    return (
      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        padding: 20
      }}>
        <div style={{
          maxWidth: 800,
          margin: "0 auto",
          background: "#fff",
          borderRadius: 12,
          padding: 32,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
        }}>
          <h1 style={{ margin: "0 0 24px 0", color: "#333", textAlign: "center" }}>
            Correct Answer
          </h1>

          <div style={{
            background: "#f1f8e9",
            border: "2px solid #4caf50",
            borderRadius: 12,
            padding: 24,
            textAlign: "center"
          }}>
            <h2 style={{ margin: "0 0 16px 0", color: "#333" }}>
              {currentQuestion.text}
            </h2>
            
            <div style={{
              background: "#4caf50",
              color: "#fff",
              padding: "16px 20px",
              borderRadius: 8,
              fontWeight: 600,
              fontSize: 18,
              display: "inline-block"
            }}>
              {correctChoice?.text}
            </div>

            {selectedChoice === correctChoice?.id && (
              <div style={{
                marginTop: 16,
                color: "#4caf50",
                fontWeight: 600
              }}>
                ✓ Correct!
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (phase === "scoreboard") {
    return (
      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        padding: 20
      }}>
        <div style={{
          maxWidth: 800,
          margin: "0 auto",
          background: "#fff",
          borderRadius: 12,
          padding: 32,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
        }}>
          <h1 style={{ margin: "0 0 24px 0", color: "#333", textAlign: "center" }}>
            Question Results
          </h1>

          <div style={{
            background: "#f8f9ff",
            border: "2px solid #e0e0e0",
            borderRadius: 12,
            padding: 24
          }}>
            <h3 style={{ margin: "0 0 16px 0", color: "#333" }}>Answer Distribution</h3>
            
            {currentQuestion?.choices.map((choice) => (
              <div
                key={choice.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 0",
                  borderBottom: "1px solid #f0f0f0"
                }}
              >
                <span style={{ fontWeight: 600, color: "#333" }}>
                  {choice.text}
                </span>
                <span style={{ color: "#666" }}>
                  {counts[choice.id] || 0} votes
                </span>
              </div>
            ))}
          </div>
        </div>
    </div>
  );
  }

  return null;
}

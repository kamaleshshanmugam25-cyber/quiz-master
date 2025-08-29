import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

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
  const [wsConnected, setWsConnected] = useState(false);
  const timerRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const playerName = localStorage.getItem("playerName");

  useEffect(() => {
    const token = localStorage.getItem("authToken");

    const connectWebSocket = () => {
      if (isConnectingRef.current || wsRef.current?.readyState === WebSocket.OPEN) {
        return;
      }

      const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
      const websocket = new WebSocket(wsUrl);
      isConnectingRef.current = true;

      websocket.onopen = () => {
        console.log("WebSocket connected in AnswerPage");
        setWsConnected(true);
        // Join the session
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName
        }));
      };

      websocket.onmessage = (event) => {
        let data = null;
        try {
          if (event && typeof event.data === "string" && event.data.trim() !== "") {
            data = JSON.parse(event.data);
          } else if (event && typeof event.data === "object" && event.data !== null) {
            data = event.data;
          }
        } catch (e) {
          console.warn("Received non-JSON WebSocket message in AnswerPage:", event?.data);
          return; // Ignore malformed payloads safely
        }
        if (!data || typeof data !== "object") {
          return; // Ignore null/empty messages
        }
        console.log("WebSocket message received in AnswerPage:", data);
        
        if (data.type === 'question') {
          console.log("Question received:", data.question);
          setCurrentQuestion(data.question);
          setTimeLeft(data.expires_in);
          setPhase("question");
          setSelectedChoice(null);
          setAnswered(false);
          setStartTime(Date.now());
          setCounts({});
        } else if (data.type === 'question_closed') {
          console.log("Question closed, showing reveal");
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
        console.error("WebSocket error in AnswerPage:", error);
        setWsConnected(false);
      };

      websocket.onclose = (event) => {
        console.log("WebSocket disconnected in AnswerPage");
        setWsConnected(false);
        isConnectingRef.current = false;
        if (event.code !== 1000) {
          reconnectAttemptsRef.current += 1;
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current - 1), 10000);
          setTimeout(connectWebSocket, delay);
        } else {
          reconnectAttemptsRef.current = 0;
        }
      };

      wsRef.current = websocket;
      setWs(websocket);
    };

    const getAuthHeaders = () => (token ? { Authorization: `Token ${token}` } : {});

    const checkSessionStatus = async () => {
      try {
        let session = null;
        if (token) {
          const response = await axios.get(`http://localhost:8000/api/session/${sessionCode}/`, { headers: getAuthHeaders() });
          session = response.data;
        } else {
          const validate = await axios.get(`http://localhost:8000/api/validate-pin/${sessionCode}/`);
          session = validate?.data?.valid ? { started: true } : { started: false };
        }
        
        if (session.started && session.current_quiz_set) {
          console.log("Session is already started, setting up for questions");
          setPhase("waiting");
        } else if (!session.started) {
          console.log("Session not started yet, waiting...");
          setPhase("waiting");
        }
      } catch (error) {
        console.error("Failed to check session status:", error);
      }
    };

    connectWebSocket();
    checkSessionStatus();

    return () => {
      if (wsRef.current) {
        wsRef.current.close(1000, "Leaving page");
        wsRef.current = null;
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
    
    if (ws && wsConnected) {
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
          <p style={{ margin: "0 0 16px 0", color: "#666" }}>
            The host will broadcast the next question shortly...
          </p>
          <div style={{ 
            padding: "8px 16px", 
            background: wsConnected ? "#4caf50" : "#ff4757", 
            color: "#fff", 
            borderRadius: 6,
            fontSize: 14
          }}>
            {wsConnected ? "Connected" : "Connecting..."}
          </div>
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
              {currentQuestion.choices.map((choice, idx) => (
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
                  {`${String.fromCharCode(65 + idx)}. ${choice.text}`}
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
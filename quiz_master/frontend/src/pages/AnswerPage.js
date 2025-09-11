import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";

export default function AnswerPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [shuffledChoices, setShuffledChoices] = useState([]);
  const [choiceMapping, setChoiceMapping] = useState({}); // Maps shuffled index to original choice ID
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [phase, setPhase] = useState("waiting"); // waiting, question, reveal, scoreboard
  const [counts, setCounts] = useState({});
  const [participants, setParticipants] = useState([]);
  const [ws, setWs] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessMessage, setAccessMessage] = useState("");
  const [sessionInfo, setSessionInfo] = useState(null);
  const timerRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const playerName = sessionStorage.getItem("playerName");

  // Function to shuffle choices and create mapping
  const shuffleChoices = (choices) => {
    // Create a copy of choices with their original indices
    const choicesWithIndex = choices.map((choice, index) => ({ ...choice, originalIndex: index }));
    
    // Shuffle using Fisher-Yates algorithm with a seed based on player name and session code
    const seed = (playerName + sessionCode).split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    // Simple seeded random number generator
    let random = Math.abs(seed);
    const seededRandom = () => {
      random = (random * 9301 + 49297) % 233280;
      return random / 233280;
    };
    
    // Shuffle the array
    const shuffled = [...choicesWithIndex];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(seededRandom() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    // Create mapping from shuffled index to original choice ID
    const mapping = {};
    shuffled.forEach((choice, shuffledIndex) => {
      mapping[shuffledIndex] = choice.id;
    });
    
    return { shuffled, mapping };
  };

  // Access control check
  useEffect(() => {
    const checkAccess = async () => {
      // Check if required session data exists
      const sessionId = sessionStorage.getItem("sessionId");
      const playerName = sessionStorage.getItem("playerName");
      const selectedAvatar = sessionStorage.getItem("selectedAvatar");
      
      if (!sessionId || !playerName || selectedAvatar === null) {
        setAccessDenied(true);
        setAccessMessage("Missing session information. Please join the session first.");
        return;
      }

      // Check if session code matches stored session ID
      if (sessionId !== sessionCode) {
        setAccessDenied(true);
        setAccessMessage("Session mismatch. Please join the correct session.");
        return;
      }

      // Check if user has already joined this session
      const joinedToken = localStorage.getItem(`joined_token_${sessionCode}`);
      if (!joinedToken) {
        setAccessDenied(true);
        setAccessMessage("You haven't joined this session. Please join first.");
        return;
      }

      // Check if quiz has already started and if user is allowed to join
      try {
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`));
        const sessionData = response.data;
        setSessionInfo(sessionData);
        
        if (sessionData.started) {
          // Check if user is already a participant
          const isParticipant = sessionData.participants && 
            sessionData.participants.some(p => p.username === playerName);
          
          if (!isParticipant) {
            setAccessDenied(true);
            setAccessMessage("The quiz has already started. New participants cannot join.");
            return;
          }
        }
      } catch (error) {
        console.error("Error checking session status:", error);
        setAccessDenied(true);
        setAccessMessage("Unable to verify session status. Please try again.");
        return;
      }
    };

    checkAccess();
  }, [sessionCode]);

  useEffect(() => {
    // Don't proceed if access is denied or if we haven't completed access validation yet
    if (accessDenied || sessionInfo === null) {
      return;
    }

    const token = localStorage.getItem("authToken");

    const connectWebSocket = () => {
      if (isConnectingRef.current || wsRef.current?.readyState === WebSocket.OPEN) {
        return;
      }

      const wsAddress = wsUrl(`ws/quiz/${sessionCode}/`);
      const websocket = new WebSocket(wsAddress);
      isConnectingRef.current = true;

      websocket.onopen = () => {
        console.log("WebSocket connected in AnswerPage");
        setWsConnected(true);
        // Join the session
        const selectedAvatar = parseInt(sessionStorage.getItem(`selectedAvatar_${sessionCode}`) || sessionStorage.getItem("selectedAvatar") || "0");
        websocket.send(JSON.stringify({
          action: 'join',
          username: playerName,
          avatar_id: selectedAvatar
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
          
          // Shuffle choices for this participant
          const { shuffled, mapping } = shuffleChoices(data.question.choices);
          setShuffledChoices(shuffled);
          setChoiceMapping(mapping);
          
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
          // Show correct answer for 5 seconds, then go back to waiting
          setTimeout(() => {
            setPhase("waiting");
          }, 5000);
        } else if (data.type === 'graph_update') {
          setCounts(data.counts);
        } else if (data.type === 'next_question') {
          setPhase("waiting");
          setCurrentQuestion(null);
        } else if (data.type === 'quiz_ended') {
          navigate(`/result/${sessionCode}`);
        } else if (data.type === 'join_denied') {
          console.log("Join denied:", data.message);
          setAccessDenied(true);
          setAccessMessage(data.message || "Access denied. Please join through the proper flow.");
          if (wsRef.current) {
            wsRef.current.close();
          }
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
          const response = await axios.get(apiUrl(`api/session/${sessionCode}/`), { headers: getAuthHeaders() });
          session = response.data;
        } else {
          const validate = await axios.get(apiUrl(`api/validate-pin/${sessionCode}/`));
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
  }, [sessionCode, playerName, navigate, accessDenied, sessionInfo]);

  // Persist participants to sessionStorage for this session and a generic key
  useEffect(() => {
    try {
      const usernames = (participants || []).map(p => String(p.username));
      const perSessionKey = `participants_${String(sessionCode || "")}`;
      try { window.sessionStorage.setItem(perSessionKey, JSON.stringify(usernames)); } catch {}
      try { window.sessionStorage.setItem('participants', JSON.stringify(usernames)); } catch {}
    } catch {}
  }, [participants, sessionCode]);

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

  const handleAnswer = (shuffledIndex) => {
    if (answered || phase !== "question") return;
    
    // Map shuffled index back to original choice ID
    const originalChoiceId = choiceMapping[shuffledIndex];
    if (!originalChoiceId) return;
    
    setSelectedChoice(originalChoiceId);
    setAnswered(true);
    
    const responseTime = Date.now() - startTime;
    
    if (ws && wsConnected) {
      ws.send(JSON.stringify({
        action: 'answer',
        username: playerName,
        question_id: currentQuestion.id,
        selected_choice_id: originalChoiceId,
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

  // Show access denied UI if access is denied
  if (accessDenied) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        fontFamily: "'Inter', 'Poppins', sans-serif",
        padding: 16
      }}>
        <div style={{
          background: "#fff",
          padding: 32,
          borderRadius: 20,
          textAlign: "center",
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
          width: "100%",
          maxWidth: 420
        }}>
          <h2 style={{ margin: "0 0 16px 0", color: "#e74c3c" }}>
            Access Denied
          </h2>
          <p style={{ margin: "0 0 24px 0", color: "#666", lineHeight: 1.5 }}>
            {accessMessage}
          </p>
          <div style={{ display: "flex", gap: 12, flexDirection: "column" }}>
            <button
              onClick={() => navigate(`/join/details?code=${encodeURIComponent(sessionCode)}`)}
              style={{
                width: "100%",
                padding: "14px 24px",
                borderRadius: 16,
                border: "none",
                background: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: 16,
                boxShadow: "0 8px 25px rgba(139, 92, 246, 0.3)",
              }}
            >
              Join Session
            </button>
            <button
              onClick={() => navigate("/")}
              style={{
                width: "100%",
                padding: "12px 24px",
                borderRadius: 16,
                border: "2px solid #8b5cf6",
                background: "#fff",
                color: "#8b5cf6",
                fontWeight: 600,
                cursor: "pointer",
                fontSize: 16,
              }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "waiting") {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        fontFamily: "'Inter', 'Poppins', sans-serif",
        padding: 16
      }}>
        <div style={{
          background: "#fff",
          padding: 24,
          borderRadius: 20,
          textAlign: "center",
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
          width: "100%",
          maxWidth: 420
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
        padding: 16,
        fontFamily: "'Inter', 'Poppins', sans-serif"
      }}>
        <div style={{
          maxWidth: 420,
          width: "100%",
          margin: "0 auto",
          background: "#fff",
          borderRadius: 20,
          padding: 24,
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
              {shuffledChoices.map((choice, idx) => (
                <button
                  key={choice.id}
                  onClick={() => handleAnswer(idx)}
                  disabled={answered}
                  style={{
                    padding: "16px 16px",
                    borderRadius: 12,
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
        padding: 16,
        fontFamily: "'Inter', 'Poppins', sans-serif"
      }}>
        <div style={{
          maxWidth: 420,
          width: "100%",
          margin: "0 auto",
          background: "#fff",
          borderRadius: 20,
          padding: 24,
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



  return null;
}
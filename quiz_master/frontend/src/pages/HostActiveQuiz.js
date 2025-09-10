import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl, wsUrl } from "../config";
import axios from "axios";
import AdminSidebar from "../components/AdminSidebar";

export default function HostActiveQuiz() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ws, setWs] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const pendingMessageRef = useRef(null);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [quizSetIndex, setQuizSetIndex] = useState(0);
  const [questionPhase, setQuestionPhase] = useState("waiting"); // waiting, active, finished
  const [decorativeElements, setDecorativeElements] = useState([]);
  const token = localStorage.getItem("authToken");

  // Check if all quiz sets are completed
  const areAllQuizSetsCompleted = () => {
    if (!session || !session.quiz_sets) return false;
    return session.quiz_sets.every(quizSet => quizSet.completed);
  };

  // Check if there are more quiz sets available after the current one
  const hasNextQuizSet = () => {
    if (!session || !session.quiz_sets || !session.current_quiz_set) return false;
    
    // Find the current quiz set in the session's quiz sets
    const currentQuizSetIndex = session.quiz_sets.findIndex(
      sessionQuizSet => sessionQuizSet.quiz_set.id === session.current_quiz_set.id
    );
    
    // Check if there are more quiz sets after the current one
    return currentQuizSetIndex < session.quiz_sets.length - 1;
  };

  useEffect(() => {
    const loadSession = async () => {
      try {
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`), {
          headers: { Authorization: `Token ${token}` }
        });
        setSession(response.data);
        setQuizStarted(response.data.started);
        if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
          const currentIndex = response.data.current_question_index || 0;
          setCurrentQuestion(response.data.current_quiz_set.questions[currentIndex]);
          setQuestionIndex(currentIndex);
        }
      } catch (error) {
        console.error("Failed to load session:", error);
        alert("Failed to load session information");
      } finally {
        setLoading(false);
      }
    };

    const connectWebSocket = () => {
      if (isConnectingRef.current || wsRef.current?.readyState === WebSocket.OPEN) {
        return;
      }

      const wsAddress = wsUrl(`ws/quiz/${sessionCode}/`);
      const websocket = new WebSocket(wsAddress);
      isConnectingRef.current = true;

      websocket.onopen = () => {
        console.log("WebSocket connected in HostActiveQuiz");
        setWsConnected(true);
        isConnectingRef.current = false;
        reconnectAttemptsRef.current = 0;
        // Flush any pending message (e.g., broadcast clicked while reconnecting)
        if (pendingMessageRef.current) {
          try {
            websocket.send(pendingMessageRef.current);
          } catch (e) {
            console.warn("Failed to flush pending message:", e);
          }
          pendingMessageRef.current = null;
        }
      };

      websocket.onmessage = (event) => {
        try {
          const data = event.data ? JSON.parse(event.data) : null;
          if (data && data.type) {
            if (data.type === 'question_closed') {
              setQuestionPhase("finished");
            } else if (data.type === 'next_question') {
              setQuestionPhase("waiting");
            }
          }
        } catch (error) {
          console.error("WebSocket message parsing error:", error);
        }
      };

      websocket.onerror = (error) => {
        console.error("WebSocket error in HostActiveQuiz:", error);
        setWsConnected(false);
      };

      websocket.onclose = (event) => {
        console.log("WebSocket disconnected in HostActiveQuiz");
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

    loadSession();
    connectWebSocket();

    // Poll for participants
    const participantInterval = setInterval(async () => {
      try {
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
        setParticipants(response.data);
      } catch (error) {
        console.error("Failed to fetch participants:", error);
      }
    }, 2000);

    return () => {
      if (wsRef.current) {
        wsRef.current.close(1000, "Leaving host page");
        wsRef.current = null;
      }
      clearInterval(participantInterval);
    };
  }, [sessionCode, token]);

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

  const startQuiz = async () => {
    try {
      console.log("Starting quiz...");
      console.log("WebSocket status:", wsConnected ? "Connected" : "Not connected");
      console.log("WebSocket object:", ws ? "Exists" : "Not exists");
      
      const response = await axios.post(apiUrl(`api/session/${sessionCode}/start/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      console.log("Quiz started successfully:", response.data);
      setSession(response.data);
      setQuizStarted(true);
      if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
        setCurrentQuestion(response.data.current_quiz_set.questions[0]);
        setQuestionIndex(0);
        setQuestionPhase("waiting");
      }
      
      // Notify participants via WebSocket
      if (ws && wsConnected) {
        console.log("Sending start_quiz WebSocket message");
        const message = JSON.stringify({ action: 'start_quiz' });
        console.log("WebSocket message to send:", message);
        ws.send(message);
        console.log("WebSocket message sent successfully");
      } else {
        console.warn("WebSocket not connected, but quiz started via REST API");
        console.log("WebSocket connection status:", { ws: !!ws, wsConnected });
      }
    } catch (error) {
      console.error("Failed to start quiz:", error);
      alert("Failed to start quiz");
    }
  };

  const endQuiz = async () => {
    try {
      const response = await axios.post(apiUrl(`api/session/${sessionCode}/end/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      setSession(response.data);
      setQuizStarted(false);
      setCurrentQuestion(null);
      setQuestionIndex(0);
      setQuestionPhase("waiting");
      
      // Notify participants via WebSocket
      if (ws) {
        ws.send(JSON.stringify({ action: 'end_quiz' }));
      }
      
      // Stay on the host page instead of navigating to results
    } catch (error) {
      console.error("Failed to end quiz:", error);
      if (error.response?.status === 404) {
        // Quiz might already be ended, just update the state
        setQuizStarted(false);
        setCurrentQuestion(null);
        setQuestionIndex(0);
        setQuestionPhase("waiting");
      } else {
        alert("Failed to end quiz");
      }
    }
  };

  const endSessionAndReturn = async () => {
    if (quizStarted) {
      const shouldEnd = window.confirm("The quiz is currently active. Do you want to end it and return to quiz management?");
      if (!shouldEnd) return;
    }
    
    try {
      await axios.post(apiUrl(`api/session/${sessionCode}/end-session/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      
      // Notify participants via WebSocket
      if (ws) {
        ws.send(JSON.stringify({ action: 'end_session' }));
      }
      
      navigate("/admin/quiz-management");
    } catch (error) {
      console.error("Failed to end session:", error);
      if (error.response?.status === 404) {
        // Session might already be finished, just navigate back
        navigate("/admin/quiz-management");
      } else {
        alert("Failed to end session");
      }
    }
  };

  const nextQuestion = async () => {
    try {
      const response = await axios.post(apiUrl(`api/session/${sessionCode}/next-question/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      
      setSession(response.data.session);
      setCurrentQuestion(response.data.next_question);
      setQuestionIndex(response.data.question_index);
      setQuestionPhase("waiting");
      
      // Notify participants via WebSocket
      if (ws) {
        ws.send(JSON.stringify({ action: 'next_question' }));
      }
    } catch (error) {
      console.error("Failed to move to next question:", error);
      if (error.response?.data?.error) {
        alert(error.response.data.error);
      } else {
        alert("Failed to move to next question");
      }
    }
  };

  const nextQuizSet = async () => {
    try {
      const response = await axios.post(apiUrl(`api/session/${sessionCode}/next/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      
      if (response.data.message === "All quiz sets completed") {
        setSession(response.data.session);
        setQuizStarted(false);
        navigate(`/result/${sessionCode}`);
      } else {
        setSession(response.data);
        if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
          setCurrentQuestion(response.data.current_quiz_set.questions[0]);
          setQuestionIndex(0);
          setQuestionPhase("waiting");
        }
        setQuizSetIndex(quizSetIndex + 1);
        
        // Notify participants via WebSocket
        if (ws) {
          ws.send(JSON.stringify({ action: 'next_quiz_set' }));
        }
      }
    } catch (error) {
      console.error("Failed to move to next quiz set:", error);
      alert("Failed to move to next quiz set");
    }
  };

  const broadcastQuestion = (question) => {
    setQuestionPhase("active");
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        const payload = {
          action: 'broadcast_question',
          question: question,
          expires_in: question.timer_seconds
        };
        wsRef.current.send(JSON.stringify(payload));
      } catch (err) {
        console.error("Failed to send broadcast over WebSocket:", err);
        setWsConnected(false);
      }
    } else {
      console.warn("Cannot broadcast: WebSocket not open. Retrying connect...");
      // Attempt to reconnect quickly and inform the UI via state
      setWsConnected(false);
      isConnectingRef.current = false;
      reconnectAttemptsRef.current = 0;
      pendingMessageRef.current = JSON.stringify({
        action: 'broadcast_question',
        question: question,
        expires_in: question.timer_seconds
      });
      // Kick a connect attempt if needed
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        // lightweight trigger; connectWebSocket guards parallel attempts
        setTimeout(() => {
          // re-use existing connectWebSocket within effect scope
          const wsAddress = wsUrl(`ws/quiz/${sessionCode}/`);
          if (!isConnectingRef.current) {
            try {
              const websocket = new WebSocket(wsAddress);
              isConnectingRef.current = true;
              websocket.onopen = () => {
                setWsConnected(true);
                isConnectingRef.current = false;
                if (pendingMessageRef.current) {
                  try { websocket.send(pendingMessageRef.current); } catch {}
                  pendingMessageRef.current = null;
                }
              };
              websocket.onclose = () => { setWsConnected(false); isConnectingRef.current = false; };
              wsRef.current = websocket;
              setWs(websocket);
            } catch {}
          }
        }, 0);
      }
    }
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        position: "relative",
        overflow: "hidden"
      }}>
        <style>
          {`
            @keyframes float {
              0%, 100% { transform: translateY(0px) rotate(0deg); }
              33% { transform: translateY(-10px) rotate(1deg); }
              66% { transform: translateY(5px) rotate(-1deg); }
            }
          `}
        </style>
        {/* Decorative Background Elements */}
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              top: `${Math.random() * 100}vh`,
              left: `${Math.random() * 100}vw`,
              fontSize: "12px",
              fontWeight: "bold",
              color: "rgba(255,255,255,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "float 4s ease-in-out infinite",
              animationDelay: `${Math.random() * 2}s`,
              zIndex: 0,
              pointerEvents: "none"
            }}
          >
            {Math.random() > 0.5 ? "Q" : "A"}
          </div>
        ))}
        <div style={{
          background: "#fff",
          padding: 40,
          borderRadius: 12,
          textAlign: "center"
        }}>
          <h2>Loading...</h2>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        position: "relative",
        overflow: "hidden"
      }}>
        <style>
          {`
            @keyframes float {
              0%, 100% { transform: translateY(0px) rotate(0deg); }
              33% { transform: translateY(-10px) rotate(1deg); }
              66% { transform: translateY(5px) rotate(-1deg); }
            }
          `}
        </style>
        {/* Decorative Background Elements */}
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              top: `${Math.random() * 100}vh`,
              left: `${Math.random() * 100}vw`,
              fontSize: "12px",
              fontWeight: "bold",
              color: "rgba(255,255,255,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "float 4s ease-in-out infinite",
              animationDelay: `${Math.random() * 2}s`,
              zIndex: 0,
              pointerEvents: "none"
            }}
          >
            {Math.random() > 0.5 ? "Q" : "A"}
          </div>
        ))}
        <div style={{
          background: "#fff",
          padding: 40,
          borderRadius: 12,
          textAlign: "center"
        }}>
          <h2>Session not found</h2>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#f5f7fb", minHeight: "100vh" }}>
      <AdminSidebar />
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        <style>
          {`
            @keyframes float {
              0%, 100% { transform: translateY(0px) rotate(0deg); }
              33% { transform: translateY(-10px) rotate(1deg); }
              66% { transform: translateY(5px) rotate(-1deg); }
            }
          `}
        </style>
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
            <div
              key={element.id}
              style={{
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
            </div>
          );
        })}
        <div style={{
          maxWidth: 1200,
          margin: "0 auto",
          background: "#fff",
          borderRadius: 12,
          padding: 24,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
        }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24,
            borderBottom: "2px solid #f0f0f0",
            paddingBottom: 16
          }}>
            <div>
              <h1 style={{ margin: "0 0 8px 0", color: "#333" }}>Start Quiz</h1>
              <p style={{ margin: 0, color: "#666" }}>
                Session ID: <strong>{sessionCode}</strong>
              </p>
              <div style={{ 
                marginTop: 8,
                padding: "4px 8px", 
                background: wsConnected ? "#4caf50" : "#ff4757", 
                color: "#fff", 
                borderRadius: 4,
                fontSize: 12,
                display: "inline-block"
              }}>
                {wsConnected ? "Connected" : "Connecting..."}
              </div>
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="button-hover"
                onClick={endSessionAndReturn}
                style={{
                  padding: "10px 16px",
                  borderRadius: 8,
                  border: "2px solid #ff4757",
                  background: "#fff",
                  color: "#ff4757",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 71, 87, 0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
                onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
              >
                End Session
              </button>
              {(!quizStarted || areAllQuizSetsCompleted()) ? (
                <button className="button-hover"
                  onClick={startQuiz}
                  disabled={participants.length === 0}
                  style={{
                    padding: "12px 24px",
                    borderRadius: 8,
                    border: "none",
                    background: participants.length === 0 ? "#ccc" : "#4caf50",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: participants.length === 0 ? "not-allowed" : "pointer",
                    fontSize: 16
                  }}
                  onMouseEnter={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(76, 175, 80, 0.4)"; } }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                  onMouseDown={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "scale(0.95)"; } }}
                  onMouseUp={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "translateY(-2px)"; } }}
                >
                  {participants.length === 0 ? "Waiting for Participants" : "Start Quiz"}
                </button>
              ) : (
                <button className="button-hover"
                  onClick={endQuiz}
                  style={{
                    padding: "12px 24px",
                    borderRadius: 8,
                    border: "none",
                    background: "#ff4757",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                    fontSize: 16
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 71, 87, 0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                  onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
                  onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
                >
                  End Quiz
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24 }}>
            <div>
              <h2 style={{ color: "#333", marginBottom: 16 }}>
                Quiz Sets ({session.quiz_sets?.length || 0})
              </h2>
              
              {session.quiz_sets?.map((sessionQuizSet, index) => (
                <div
                  key={sessionQuizSet.id}
                  style={{
                    border: "2px solid #e0e0e0",
                    borderRadius: 12,
                    padding: 20,
                    marginBottom: 16,
                    background: sessionQuizSet.completed ? "#f8f9fa" : "#fff",
                    opacity: sessionQuizSet.completed ? 0.7 : 1
                  }}
                >
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                  }}>
                    <div>
                      <h3 style={{
                        margin: "0 0 8px 0",
                        color: "#333",
                        fontSize: 18
                      }}>
                        {sessionQuizSet.quiz_set.title}
                      </h3>
                      <p style={{
                        margin: 0,
                        color: "#666",
                        fontSize: 14
                      }}>
                        {sessionQuizSet.quiz_set.questions?.length || 0} questions
                      </p>
                      {sessionQuizSet.completed && (
                        <span style={{
                          background: "#4caf50",
                          color: "#fff",
                          padding: "4px 8px",
                          borderRadius: 4,
                          fontSize: 12,
                          fontWeight: 600
                        }}>
                          Completed
                        </span>
                      )}
                    </div>
                    {quizStarted && session.current_quiz_set?.id === sessionQuizSet.quiz_set.id && (
                      <span style={{
                        background: "#ff9800",
                        color: "#fff",
                        padding: "6px 12px",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600
                      }}>
                        Active
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {quizStarted && session.current_quiz_set && (
                <div style={{
                  border: "2px solid #4caf50",
                  borderRadius: 12,
                  padding: 20,
                  marginTop: 24,
                  background: "#f1f8e9"
                }}>
                  <h3 style={{ margin: "0 0 16px 0", color: "#333" }}>
                    Current Quiz Set: {session.current_quiz_set.title}
                  </h3>
                  {currentQuestion && (
                    <div style={{ 
                      marginBottom: 16, 
                      padding: "8px 12px", 
                      background: questionPhase === "active" ? "#fff3cd" : questionPhase === "finished" ? "#d4edda" : "#f8f9fa",
                      border: `2px solid ${questionPhase === "active" ? "#ffeaa7" : questionPhase === "finished" ? "#4caf50" : "#e9ecef"}`,
                      borderRadius: 8,
                      fontSize: 14
                    }}>
                      <strong>Current Question {questionIndex + 1}:</strong> {currentQuestion.text}
                      <br />
                      <span style={{ 
                        color: questionPhase === "active" ? "#856404" : questionPhase === "finished" ? "#155724" : "#6c757d",
                        fontSize: 12 
                      }}>
                        Status: {questionPhase === "active" ? "Active" : questionPhase === "finished" ? "Finished" : "Waiting"}
                      </span>
                      {session.current_quiz_set && session.current_quiz_set.questions && (
                        <div style={{ 
                          marginTop: 8, 
                          fontSize: 12, 
                          color: "#666" 
                        }}>
                          Progress: {questionIndex + 1} of {session.current_quiz_set.questions.length} questions
                        </div>
                      )}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 12 }}>
                    <button className="button-hover"
                      onClick={() => {
                        if (currentQuestion) {
                          broadcastQuestion(currentQuestion);
                        }
                      }}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: "#6a11cb",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: "pointer"
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(106, 17, 203, 0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                      onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
                      onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
                    >
                      Broadcast Current Question
                    </button>
                    <button className="button-hover"
                      onClick={nextQuestion}
                      disabled={questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: (questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "#ccc" : "#4caf50",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: (questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "not-allowed" : "pointer"
                      }}
                      onMouseEnter={(e) => { 
                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                          e.currentTarget.style.boxShadow = "0 4px 10px rgba(76, 175, 80, 0.4)"; 
                        }
                      }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                      onMouseDown={(e) => { 
                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "scale(0.95)"; 
                        }
                      }}
                      onMouseUp={(e) => { 
                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                        }
                      }}
                    >
                      Next Question
                    </button>
                    {questionPhase === "active" && (
                      <button className="button-hover"
                        onClick={() => setQuestionPhase("finished")}
                        style={{
                          padding: "10px 20px",
                          borderRadius: 8,
                          border: "none",
                          background: "#ffc107",
                          color: "#000",
                          fontWeight: 600,
                          cursor: "pointer"
                        }}
                        onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 193, 7, 0.4)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                        onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
                        onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
                      >
                        Mark Finished
                      </button>
                    )}
                    <button className="button-hover"
                      onClick={nextQuizSet}
                      disabled={!hasNextQuizSet()}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: !hasNextQuizSet() ? "#ccc" : "#ff9800",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: !hasNextQuizSet() ? "not-allowed" : "pointer"
                      }}
                      onMouseEnter={(e) => { 
                        if (hasNextQuizSet()) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                          e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 152, 0, 0.4)"; 
                        }
                      }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                      onMouseDown={(e) => { 
                        if (hasNextQuizSet()) {
                          e.currentTarget.style.transform = "scale(0.95)"; 
                        }
                      }}
                      onMouseUp={(e) => { 
                        if (hasNextQuizSet()) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                        }
                      }}
                    >
                      Next Quiz Set
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <h3 style={{ color: "#333", marginBottom: 16 }}>
                Participants ({participants.length})
              </h3>
              <div style={{
                border: "1px solid #e0e0e0",
                borderRadius: 8,
                padding: 16,
                maxHeight: 400,
                overflowY: "auto"
              }}>
                {participants.length === 0 ? (
                  <p style={{ textAlign: "center", color: "#666" }}>
                    No participants yet
                  </p>
                ) : (
                  participants.map((participant, index) => (
                    <div
                      key={participant.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 0",
                        borderBottom: index < participants.length - 1 ? "1px solid #f0f0f0" : "none"
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "#333" }}>
                        {participant.username}
                      </span>
                      <span style={{ color: "#666", fontSize: 14 }}>
                        {participant.score} pts
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/*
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

            <div

              key={element.id}

              style={{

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

            </div>

          );

        })}

        <div style={{

          maxWidth: 1200,

          margin: "0 auto",

          background: "#fff",

          borderRadius: 12,

          padding: 24,

          boxShadow: "0 10px 30px rgba(0,0,0,0.15)"

        }}>

          <div style={{

            display: "flex",

            justifyContent: "space-between",

            alignItems: "center",

            marginBottom: 24,

            borderBottom: "2px solid #f0f0f0",

            paddingBottom: 16

          }}>

            <div>

              <h1 style={{ margin: "0 0 8px 0", color: "#333" }}>Start Quiz</h1>

              <p style={{ margin: 0, color: "#666" }}>

                Session ID: <strong>{sessionCode}</strong>

              </p>

              <div style={{ 

                marginTop: 8,

                padding: "4px 8px", 

                background: wsConnected ? "#4caf50" : "#ff4757", 

                color: "#fff", 

                borderRadius: 4,

                fontSize: 12,

                display: "inline-block"

              }}>

                {wsConnected ? "Connected" : "Connecting..."}

              </div>

            </div>

            <div style={{ display: "flex", gap: 12 }}>

              <button className="button-hover"

                onClick={endSessionAndReturn}

                style={{

                  padding: "10px 16px",

                  borderRadius: 8,

                  border: "2px solid #ff4757",

                  background: "#fff",

                  color: "#ff4757",

                  fontWeight: 600,

                  cursor: "pointer"

                }}

                onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 71, 87, 0.4)"; }}

                onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}

                onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}

              >

                End Session

              </button>

              {!quizStarted ? (

                <button className="button-hover"

                  onClick={startQuiz}

                  disabled={participants.length === 0}

                  style={{

                    padding: "12px 24px",

                    borderRadius: 8,

                    border: "none",

                    background: participants.length === 0 ? "#ccc" : "#4caf50",

                    color: "#fff",

                    fontWeight: 600,

                    cursor: participants.length === 0 ? "not-allowed" : "pointer",

                    fontSize: 16

                  }}

                  onMouseEnter={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(76, 175, 80, 0.4)"; } }}

                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                  onMouseDown={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "scale(0.95)"; } }}

                  onMouseUp={(e) => { if (participants.length !== 0) { e.currentTarget.style.transform = "translateY(-2px)"; } }}

                >

                  {participants.length === 0 ? "Waiting for Participants" : "Start Quiz"}

                </button>

              ) : (

                <button className="button-hover"

                  onClick={endQuiz}

                  style={{

                    padding: "12px 24px",

                    borderRadius: 8,

                    border: "none",

                    background: "#ff4757",

                    color: "#fff",

                    fontWeight: 600,

                    cursor: "pointer",

                    fontSize: 16

                  }}

                  onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 71, 87, 0.4)"; }}

                  onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                  onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}

                  onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}

                >

                  End Quiz

                </button>

              )}

            </div>

          </div>



          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24 }}>

            <div>

              <h2 style={{ color: "#333", marginBottom: 16 }}>

                Quiz Sets ({session.quiz_sets?.length || 0})

              </h2>

              

              {session.quiz_sets?.map((sessionQuizSet, index) => (

                <div

                  key={sessionQuizSet.id}

                  style={{

                    border: "2px solid #e0e0e0",

                    borderRadius: 12,

                    padding: 20,

                    marginBottom: 16,

                    background: sessionQuizSet.completed ? "#f8f9fa" : "#fff",

                    opacity: sessionQuizSet.completed ? 0.7 : 1

                  }}

                >

                  <div style={{

                    display: "flex",

                    justifyContent: "space-between",

                    alignItems: "center"

                  }}>

                    <div>

                      <h3 style={{

                        margin: "0 0 8px 0",

                        color: "#333",

                        fontSize: 18

                      }}>

                        {sessionQuizSet.quiz_set.title}

                      </h3>

                      <p style={{

                        margin: 0,

                        color: "#666",

                        fontSize: 14

                      }}>

                        {sessionQuizSet.quiz_set.questions?.length || 0} questions

                      </p>

                      {sessionQuizSet.completed && (

                        <span style={{

                          background: "#4caf50",

                          color: "#fff",

                          padding: "4px 8px",

                          borderRadius: 4,

                          fontSize: 12,

                          fontWeight: 600

                        }}>

                          Completed

                        </span>

                      )}

                    </div>

                    {quizStarted && session.current_quiz_set?.id === sessionQuizSet.quiz_set.id && (

                      <span style={{

                        background: "#ff9800",

                        color: "#fff",

                        padding: "6px 12px",

                        borderRadius: 6,

                        fontSize: 12,

                        fontWeight: 600

                      }}>

                        Active

                      </span>

                    )}

                  </div>

                </div>

              ))}



              {quizStarted && session.current_quiz_set && (

                <div style={{

                  border: "2px solid #4caf50",

                  borderRadius: 12,

                  padding: 20,

                  marginTop: 24,

                  background: "#f1f8e9"

                }}>

                  <h3 style={{ margin: "0 0 16px 0", color: "#333" }}>

                    Current Quiz Set: {session.current_quiz_set.title}

                  </h3>

                  {currentQuestion && (

                    <div style={{ 

                      marginBottom: 16, 

                      padding: "8px 12px", 

                      background: questionPhase === "active" ? "#fff3cd" : questionPhase === "finished" ? "#d4edda" : "#f8f9fa",

                      border: `2px solid ${questionPhase === "active" ? "#ffeaa7" : questionPhase === "finished" ? "#4caf50" : "#e9ecef"}`,

                      borderRadius: 8,

                      fontSize: 14

                    }}>

                      <strong>Current Question {questionIndex + 1}:</strong> {currentQuestion.text}

                      <br />

                      <span style={{ 

                        color: questionPhase === "active" ? "#856404" : questionPhase === "finished" ? "#155724" : "#6c757d",

                        fontSize: 12 

                      }}>

                        Status: {questionPhase === "active" ? "Active" : questionPhase === "finished" ? "Finished" : "Waiting"}

                      </span>

                      {session.current_quiz_set && session.current_quiz_set.questions && (

                        <div style={{ 

                          marginTop: 8, 

                          fontSize: 12, 

                          color: "#666" 

                        }}>

                          Progress: {questionIndex + 1} of {session.current_quiz_set.questions.length} questions

                        </div>

                      )}

                    </div>

                  )}

                  <div style={{ display: "flex", gap: 12 }}>

                    <button className="button-hover"

                      onClick={() => {

                        if (currentQuestion) {

                          broadcastQuestion(currentQuestion);

                        }

                      }}

                      style={{

                        padding: "10px 20px",

                        borderRadius: 8,

                        border: "none",

                        background: "#6a11cb",

                        color: "#fff",

                        fontWeight: 600,

                        cursor: "pointer"

                      }}

                      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(106, 17, 203, 0.4)"; }}

                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                      onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}

                      onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}

                    >

                      Broadcast Current Question

                    </button>

                    <button className="button-hover"

                      onClick={nextQuestion}

                      disabled={questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1}

                      style={{

                        padding: "10px 20px",

                        borderRadius: 8,

                        border: "none",

                        background: (questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "#ccc" : "#4caf50",

                        color: "#fff",

                        fontWeight: 600,

                        cursor: (questionPhase !== "finished" || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "not-allowed" : "pointer"

                      }}

                      onMouseEnter={(e) => { 

                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {

                          e.currentTarget.style.transform = "translateY(-2px)"; 

                          e.currentTarget.style.boxShadow = "0 4px 10px rgba(76, 175, 80, 0.4)"; 

                        }

                      }}

                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                      onMouseDown={(e) => { 

                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {

                          e.currentTarget.style.transform = "scale(0.95)"; 

                        }

                      }}

                      onMouseUp={(e) => { 

                        if (questionPhase === "finished" && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {

                          e.currentTarget.style.transform = "translateY(-2px)"; 

                        }

                      }}

                    >

                      Next Question

                    </button>

                    {questionPhase === "active" && (

                      <button className="button-hover"

                        onClick={() => setQuestionPhase("finished")}

                        style={{

                          padding: "10px 20px",

                          borderRadius: 8,

                          border: "none",

                          background: "#ffc107",

                          color: "#000",

                          fontWeight: 600,

                          cursor: "pointer"

                        }}

                        onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 193, 7, 0.4)"; }}

                        onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                        onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}

                        onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}

                      >

                        Mark Finished

                      </button>

                    )}

                    <button className="button-hover"

                      onClick={nextQuizSet}

                      style={{

                        padding: "10px 20px",

                        borderRadius: 8,

                        border: "none",

                        background: "#ff9800",

                        color: "#fff",

                        fontWeight: 600,

                        cursor: "pointer"

                      }}

                      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 152, 0, 0.4)"; }}

                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}

                      onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}

                      onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}

                    >

                      Next Quiz Set

                    </button>

                  </div>

                </div>

              )}

            </div>



            <div>

              <h3 style={{ color: "#333", marginBottom: 16 }}>

                Participants ({participants.length})

              </h3>

              <div style={{

                border: "1px solid #e0e0e0",

                borderRadius: 8,

                padding: 16,

                maxHeight: 400,

                overflowY: "auto"

              }}>

                {participants.length === 0 ? (

                  <p style={{ textAlign: "center", color: "#666" }}>

                    No participants yet

                  </p>

                ) : (

                  participants.map((participant, index) => (

                    <div

                      key={participant.id}

                      style={{

                        display: "flex",

                        justifyContent: "space-between",

                        alignItems: "center",

                        padding: "8px 0",

                        borderBottom: index < participants.length - 1 ? "1px solid #f0f0f0" : "none"

                      }}

                    >

                      <span style={{ fontWeight: 600, color: "#333" }}>

                        {participant.username}

                      </span>

                      <span style={{ color: "#666", fontSize: 14 }}>

                        {participant.score} pts

                      </span>

                    </div>

                  ))

                )}

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>

  );

}
*/

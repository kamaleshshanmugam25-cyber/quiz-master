import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiUrl, wsUrl } from "../config";
import axios from "axios";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI } from "../context/AdminUIContext";

export default function HostActiveQuiz() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const { eventStatus, eventCode, endEvent } = useAdminUI();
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
  const [leaderboardShown, setLeaderboardShown] = useState(false);
  const leaderboardShownRef = useRef(false);
  useEffect(() => { leaderboardShownRef.current = leaderboardShown; }, [leaderboardShown]);
  // Auto-mode state tracking
  const [activeSetIndex, setActiveSetIndex] = useState(0); // index of the active quiz_set within session.quiz_sets
  const [completedSets, setCompletedSets] = useState([]); // array of quiz_set ids that are completed
  const totalSets = session?.quiz_sets?.length || 0;
  const activeSetIndexRef = useRef(activeSetIndex);
  useEffect(() => { activeSetIndexRef.current = activeSetIndex; }, [activeSetIndex]);
  
  const token = localStorage.getItem("authToken");
  const [autoMode, setAutoMode] = useState(false);
const autoModeRef = useRef(false);
const autoTimerRef = useRef(null);
const autoRunnerRef = useRef(false); // ensures a single runner
const cancelRunRef = useRef({ cancelled: false }); // cooperative cancellation token
const participantsRef = useRef([]);
useEffect(() => {
  participantsRef.current = participants;
}, [participants]);

  const [savedSets, setSavedSets] = useState([]);
  const [selectedSets, setSelectedSets] = useState([]);

  // Chat state
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");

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

  const waitForLeaderboardShown = (timeoutMs = 15000) => {
    return new Promise((resolve) => {
      if (leaderboardShownRef.current) {
        resolve(true);
        return;
      }
      let done = false;
      const timeout = setTimeout(() => {
        if (!done) { done = true; resolve(false); }
      }, timeoutMs);

      const originalHandler = wsRef.current && wsRef.current.onmessage;
      const handler = (event) => {
        let data = null;
        try {
          if (event && typeof event.data === 'string' && event.data.trim() !== '') data = JSON.parse(event.data);
        } catch {}
        if (data && data.type === 'leaderboard_shown' && !done) {
          clearTimeout(timeout);
          done = true;
          setLeaderboardShown(true);
          if (wsRef.current) wsRef.current.onmessage = originalHandler;
          resolve(true);
          return;
        }
        if (typeof originalHandler === 'function') {
          try { originalHandler(event); } catch {}
        }
      };
      if (wsRef.current) wsRef.current.onmessage = handler;
    });
  };

// helper sleep
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

// Single orchestrator for Auto Mode
const autoHostLoop = async () => {
  if (autoRunnerRef.current) return; // already running
  autoRunnerRef.current = true;
  cancelRunRef.current.cancelled = false;

  try {
    // Ensure we have the latest session snapshot
    const fetchSession = async () => {
      const r = await axios.get(apiUrl(`api/session/${sessionCode}/`), {
        headers: { Authorization: `Token ${token}` }
      });
      setSession(r.data);
      return r.data;
    };

    let sessionSnap = session?.current_quiz_set ? session : await fetchSession();
    if (!sessionSnap?.current_quiz_set) {
      console.warn("Auto: No active quiz set found. Stopping.");
      return;
    }

    // Iterate quiz sets from the active one onward
    let currentSetIdx = sessionSnap.quiz_sets.findIndex(s => s.quiz_set.id === sessionSnap.current_quiz_set.id);
    if (currentSetIdx < 0) currentSetIdx = 0;

    while (autoModeRef.current && !cancelRunRef.current.cancelled) {
      const sets = sessionSnap.quiz_sets || [];
      const activeSet = sets[currentSetIdx];
      if (!activeSet) break;

      // Build questions snapshot for this set
      const questions = (activeSet.quiz_set?.questions || []).slice();

      setActiveSetIndex(currentSetIdx);
      setQuizSetIndex(currentSetIdx);
      activeSetIndexRef.current = currentSetIdx;

      // Start from backend index if available
      let startIndex = Number.isInteger(sessionSnap.current_question_index) ? sessionSnap.current_question_index : 0;

      for (let i = startIndex; i < questions.length; i++) {
        if (!autoModeRef.current || cancelRunRef.current.cancelled) return;

        const q = questions[i];
        setCurrentQuestion(q);
        setQuestionIndex(i);
        setQuestionPhase("active");

        // Broadcast immediately
        broadcastQuestion(q);

        const timer = q.timer_seconds || 10;
        await sleep(timer * 1000);
        if (!autoModeRef.current || cancelRunRef.current.cancelled) return;

        // Close question to trigger tallying
        try {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'close_question', question_id: q.id }));
          }
        } catch {}

        // Allow backend to tally, then wait for leaderboard
        setQuestionPhase("finished");
        setLeaderboardShown(false);
        await sleep(1000);
        await waitForLeaderboardShown(10000);

        // Optional extra pause for audience to view
        await sleep(2000);

        // Advance to next question in backend if more remain
        if (i < questions.length - 1) {
          try {
            const r = await axios.post(apiUrl(`api/session/${sessionCode}/next-question/`), {}, {
              headers: { Authorization: `Token ${token}` }
            });
            // Sync local state with backend-provided session and index
            setSession(r.data.session);
            sessionSnap = r.data.session || sessionSnap;
            setQuestionIndex(r.data.question_index);
            setCurrentQuestion(r.data.next_question || q);
            setQuestionPhase("waiting");
            // brief transition
            await sleep(800);
          } catch (err) {
            console.error("Auto: Failed to advance question:", err);
            return;
          }
        }
      }

      // Mark set completed locally
      try {
        const setId = activeSet.quiz_set?.id;
        if (setId) setCompletedSets(prev => (prev.includes(setId) ? prev : [...prev, setId]));
      } catch {}

      // If there is a next set, move backend and continue; else stop
      if (hasNextQuizSet()) {
        try {
          const r = await axios.post(apiUrl(`api/session/${sessionCode}/next/`), {}, {
            headers: { Authorization: `Token ${token}` }
          });
          setSession(r.data);
          sessionSnap = r.data;
          currentSetIdx += 1;
          setActiveSetIndex(currentSetIdx);
          setQuizSetIndex(currentSetIdx);
          activeSetIndexRef.current = currentSetIdx;
          await sleep(1000);
        } catch (err) {
          console.error("Auto: Failed to move to next set:", err);
          return;
        }
      } else {
        // All done: leave final leaderboard visible and stop
        console.log("Auto: All questions completed.");
        setQuestionPhase("finished");
        break;
      }
    }
  } finally {
    autoRunnerRef.current = false;
  }
};
  
    // Add these two functions inside your component (HostActiveQuiz)
const handleBroadcastQuestion = (question) => {
  if (question) {
    broadcastQuestion(question);
  }
};

const handleNextQuestion = async () => {
  await nextQuestion();
  if (currentQuestion) {
    broadcastQuestion(currentQuestion);
  }
};

// Update your ArrowRight key handler inside useEffect
useEffect(() => {
  const handleKeyDown = (event) => {
    if (event.key === "ArrowRight") {
      handleNextQuestion(); // ✅ use the defined function
    }
  };

  const waitForLeaderboardShown = (timeoutMs = 2000) => {
    return new Promise((resolve) => {
      if (leaderboardShownRef.current) {
        resolve(true);
        return;
      }
      let done = false;
      const timeout = setTimeout(() => {
        if (!done) { done = true; resolve(false); }
      }, timeoutMs);

      const originalHandler = wsRef.current && wsRef.current.onmessage;
      const handler = (event) => {
        let data = null;
        try {
          if (event && typeof event.data === 'string' && event.data.trim() !== '') data = JSON.parse(event.data);
        } catch {}
        if (data && data.type === 'leaderboard_shown' && !done) {
          clearTimeout(timeout);
          done = true;
          setLeaderboardShown(true);
          if (wsRef.current) wsRef.current.onmessage = originalHandler;
          resolve(true);
          return;
        }
        if (typeof originalHandler === 'function') {
          try { originalHandler(event); } catch {}
        }
      };
      if (wsRef.current) wsRef.current.onmessage = handler;
    });
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentQuestion, session]);

  useEffect(() => {
    const loadSession = async () => {
      try {
        if (!sessionCode) return;
        const response = await axios.get(apiUrl(`api/session/${sessionCode}/`), {
          headers: { Authorization: `Token ${token}` }
        });
        setSession(response.data);
        setQuizStarted(response.data.started);
        // Initialize active set index and completed sets for auto-mode
        if (response.data.quiz_sets && response.data.quiz_sets.length) {
          // completed sets (backend may already mark them)
          const completed = response.data.quiz_sets.filter(s => s.completed).map(s => s.quiz_set.id);
          setCompletedSets(completed);

          // determine active set index from current_quiz_set
          if (response.data.current_quiz_set) {
            const idx = response.data.quiz_sets.findIndex(s => s.quiz_set.id === response.data.current_quiz_set.id);
            const safeIdx = idx >= 0 ? idx : 0;
            setActiveSetIndex(safeIdx);
            setQuizSetIndex(safeIdx);
            activeSetIndexRef.current = safeIdx;
          }

          // Setup current question
          if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
            const currentIndex = response.data.current_question_index || 0;
            setCurrentQuestion(response.data.current_quiz_set.questions[currentIndex]);
            setQuestionIndex(currentIndex);
          }
        } else {
          // fallback single-set/session
          if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
            const currentIndex = response.data.current_question_index || 0;
            setCurrentQuestion(response.data.current_quiz_set.questions[currentIndex]);
            setQuestionIndex(currentIndex);
          }
        }
      } catch (error) {
        console.error("Failed to load session:", error);
        if (sessionCode) alert("Failed to load session information");
      } finally {
        setLoading(false);
      }
    };

    const connectWebSocket = () => {
      if (isConnectingRef.current || wsRef.current?.readyState === WebSocket.OPEN) {
        return;
      }

      if (!sessionCode) return;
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
        // Backend has closed the question and is tallying votes
        console.log("Question closed - vote tallying in progress");
        setQuestionPhase("finished");
        setLeaderboardShown(false);
      } else if (data.type === 'votes_tallied') {
        // Votes have been tallied (if your backend sends this)
        console.log("Votes tallied - results ready for display");
      } else if (data.type === 'leaderboard_shown') {
        console.log("Leaderboard shown with vote results");
        setLeaderboardShown(true);
      } else if (data.type === 'next_question') {
        setQuestionPhase("waiting");
        setLeaderboardShown(false);
      } else if (data.type === 'answer_submitted') {
        console.log(`Vote received from: ${data.username}`);
      } else if (data.type === 'chat_message') {
        setChatMessages(prev => [...prev, {
          id: Date.now(),
          username: data.username,
          message: data.message,
          timestamp: data.timestamp
        }]);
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
        if (sessionCode) {
          const response = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
          setParticipants(response.data);
        }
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

  useEffect(() => {
  autoModeRef.current = autoMode;
    if (autoMode && quizStarted && session?.current_quiz_set) {
      // kick off orchestrator if not running
      if (!autoRunnerRef.current) {
        autoHostLoop();
      }
    } else {
      // signal cancellation
      cancelRunRef.current.cancelled = true;
      clearTimeout(autoTimerRef.current);
    }
}, [autoMode, quizStarted, session]);
  useEffect(() => {
    const loadSets = async () => {
      if (sessionCode) return; // in session mode, not needed
      try {
        const resp = await axios.get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } });
        setSavedSets(resp.data || []);
      } catch (e) {
        console.error(e);
      }
    };
    loadSets();
  }, [sessionCode, token]);

  const addToSelection = (quizSet) => {
    if (selectedSets.find((s) => s.id === quizSet.id)) return;
    setSelectedSets((prev) => [...prev, quizSet]);
  };
  const removeFromSelection = (id) => setSelectedSets((prev) => prev.filter((s) => s.id !== id));

  const openEventQrTab = (code) => {
    const joinUrl = `${window.location.origin}/join?event=${code}`;
    const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=${encodeURIComponent(joinUrl)}`;
    const w = window.open("about:blank", `eventQR_${code}`);
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Event QR - ${code}</title><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0b1020;color:#fff"><div style="text-align:center;background:#111827;padding:28px;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.45)"><img alt="Event QR" src="${qrImg}" style="width:min(420px,80vw);height:auto;border-radius:12px;background:#fff"/><h1 style="margin:12px 0 4px">Scan to Join Event</h1><p>Code</p><div style="font-weight:800;font-size:32px;letter-spacing:4px">${code}</div><p style="opacity:.8;margin-top:8px">${joinUrl}</p></div></body></html>`);
    w.document.close();
  };

  const createSessionFromEvent = async () => {
    if (!eventStatus || eventStatus !== "active") {
      alert("Start the event first.");
      return;
    }
    if (selectedSets.length === 0) {
      alert("Please add at least one quiz set.");
      return;
    }
    try {
      const quizSetIds = selectedSets.map(s => s.id);
      const r = await axios.post(apiUrl("api/create_session/"), { quiz_set_ids: quizSetIds, event_code: eventCode }, { headers: { Authorization: `Token ${token}` } });
      const code = r.data.code;
      // Open AudienceDisplay in a new tab for broadcasting
      const audienceUrl = `${window.location.origin}/audience/${code}`;
      window.open(audienceUrl, `audienceWindow_${code}`);
      // Navigate to same page with session code to show controls
      navigate(`/admin/active/${code}`);
    } catch (e) {
      console.error(e);
      alert("Failed to create session");
    }
  };

  // Chat functions
  const sendChatMessage = () => {
    const trimmed = String(newMessage || '').trim();
    if (!trimmed) return;
    const payload = {
      action: 'chat_message',
      username: 'Host',
      text: trimmed, // backend expects 'text'; some clients also support 'message'
      ts: Date.now()
    };
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(payload));
      }
      try {
        // Also broadcast locally between tabs (host -> audience) as a fallback
        const bc = new BroadcastChannel(`quiz_chat_${String(sessionCode || '')}`);
        bc.postMessage(payload);
        // Close channel instance after posting to avoid leaks
        try { bc.close(); } catch {}
      } catch {}
      // Optimistic append for immediate UI feedback
      setChatMessages(prev => [...prev, {
        id: payload.ts,
        username: 'Host',
        message: trimmed,
        timestamp: new Date(payload.ts).toLocaleTimeString()
      }]);
      setNewMessage("");
    } catch (err) {
      console.error("Failed to send chat message:", err);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      sendChatMessage();
    }
  };

  

  const startQuiz = async () => {
    try {
      console.log("Starting quiz...");
      
      
      const response = await axios.post(apiUrl(`api/session/${sessionCode}/start/`), {}, {
        headers: { Authorization: `Token ${token}` }
      });
      
      setSession(response.data);
      setQuizStarted(true);
      if (response.data.current_quiz_set && response.data.current_quiz_set.questions) {
        const questions = response.data.current_quiz_set.questions;
      setCurrentQuestion(questions[0]);
        setQuestionIndex(0);
        setQuestionPhase("waiting");
      }
      
      // Notify participants via WebSocket
      if (ws && wsConnected) {
        ws.send(JSON.stringify({ action: 'start_quiz' }));
      }

      // If Auto Mode is ON, start orchestrator
      if (autoModeRef.current && !autoRunnerRef.current) {
        autoHostLoop();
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

  const finishCurrentQuestion = async () => {
  setQuestionPhase("finished");

  // Optionally call backend API to mark question as finished
  try {
    await axios.post(apiUrl(`api/session/${sessionCode}/finish_question/`), {
      questionId: currentQuestion.id
    }, {
      headers: { Authorization: `Token ${token}` }
    });
  } catch (err) {
    console.error("Failed to mark question finished:", err);
  }
};

  const endSessionAndReturn = async (skipConfirm = false) => {
    if (!skipConfirm && quizStarted) {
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
      
      // Return to event mode on the same page
      navigate("/admin/quiz-management");
    } catch (error) {
      console.error("Failed to end session:", error);
      if (error.response?.status === 404) {
        // Session might already be finished
        navigate("/admin/active");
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
        navigate(`/admin/quiz-management${sessionCode}`);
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

  if (loading && sessionCode) {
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

  if (!sessionCode && eventStatus === "active") {
    return (
      <div style={{ 
        background: "#f5f7fb", 
        minHeight: "100vh",
        display: "flex",
        position: "relative"
      }}>
        {/* Fixed Sidebar */}
        <div style={{ position: "fixed", left: 0, top: 0, height: "100vh", zIndex: 1000 }}>
          <AdminSidebar />
        </div>
        <div style={{ marginLeft: "260px", width: "calc(100% - 260px)", minHeight: "100vh", padding: 24}}>
          <div style={{ maxWidth: 1200, margin: "0 auto", background: "#fff", borderRadius: 12, padding: 24, boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, borderBottom: "2px solid #f0f0f0", paddingBottom: 16 }}>
              <div>
                <h1 style={{ margin: 0, color: "#333" }}>Event Live</h1>
                <p style={{ margin: 0, color: "#666" }}>Event Code: <strong>{eventCode}</strong></p>
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <button onClick={() => openEventQrTab(eventCode)} style={{ padding: "10px 16px", borderRadius: 8, border: "2px solid #0ea5e9", background: "#fff", color: "#0ea5e9", fontWeight: 600, cursor: "pointer" }}>Open Event QR</button>
                <button onClick={() => { endEvent(); navigate("/admin/quiz-management"); }} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#ef4444", color: "#fff", fontWeight: 600, cursor: "pointer" }}>End Event</button>
              </div>
            </div>

            <h2 style={{ color: "#333", marginBottom: 16 }}>Quiz Sets</h2>
            {savedSets.map((quizSet) => {
              const isSelected = !!selectedSets.find((s) => s.id === quizSet.id);
              return (
                <div key={quizSet.id} style={{ border: "2px solid #e0e0e0", borderRadius: 12, padding: 20, marginBottom: 16, background: isSelected ? "#f8f9ff" : "#fff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <h3 style={{ margin: "0 0 8px 0", color: "#333", fontSize: 18 }}>{quizSet.title}</h3>
                      <p style={{ margin: 0, color: "#666", fontSize: 14 }}>{quizSet.questions?.length || 0} questions</p>
                    </div>
                    <button onClick={() => isSelected ? removeFromSelection(quizSet.id) : addToSelection(quizSet)} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: isSelected ? "#ff4757" : "var(--admin-link)", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                      {isSelected ? "Remove" : "Add to Session"}
                    </button>
                  </div>
                </div>
              );
            })}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button onClick={createSessionFromEvent} disabled={selectedSets.length === 0} style={{ padding: "12px 20px", borderRadius: 8, border: "none", background: selectedSets.length === 0 ? "#ccc" : "var(--admin-link)", color: "#fff", fontWeight: 700, cursor: selectedSets.length === 0 ? "not-allowed" : "pointer" }}>
                Create Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session && sessionCode) {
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
    <div style={{ 
      background: "#f5f7fb", 
      minHeight: "100vh",
      display: "flex",
      position: "relative"
    }}>
      {/* Fixed Sidebar */}
      <div style={{
        position: "fixed",
        left: 0,
        top: 0,
        height: "100vh",
        zIndex: 1000
      }}>
        <AdminSidebar />
      </div>

      {/* Main Content Area */}
      <div style={{ 
        marginLeft: "260px",
        width: "calc(100% - 260px)",
        minHeight: "100vh",
        padding: 24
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
                          <button
  onClick={() => {
    setAutoMode(prev => {
      const newState = !prev;
      autoModeRef.current = newState;
      return newState;
    });
  }}
  style={{
    padding: "10px 16px",
    borderRadius: 8,
    border: "2px solid #2575fc",
    background: autoMode ? "#2575fc" : "#fff",
    color: autoMode ? "#fff" : "#2575fc",
    fontWeight: 600,
    cursor: "pointer"
  }}
>
  {autoMode ? "Auto Mode: ON" : "Auto Mode: OFF"}
</button>
              <button className="button-hover"
                onClick={() => endSessionAndReturn()}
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
              ) : null}
              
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
{currentQuestion && (questionPhase === "active" || questionPhase === "finished") && (
  <div style={{ 
    marginBottom: 16, 
    padding: "8px 12px", 
    background: questionPhase === "active" ? "#fff3cd" : "#d4edda",
    border: `2px solid ${questionPhase === "active" ? "#ffeaa7" : "#4caf50"}`,
    borderRadius: 8,
    fontSize: 14
  }}>
    <strong>Current Question {questionIndex + 1}:</strong> {currentQuestion.text}
    <br />
    <span style={{ 
      color: questionPhase === "active" ? "#856404" : "#155724",
      fontSize: 12 
    }}>
      Status: {questionPhase === "active" ? "Active" : "Finished"}
    </span>
    {session.current_quiz_set?.questions && (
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
                      disabled={autoMode || !currentQuestion}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: (autoMode || !currentQuestion) ? "#ccc" : "var(--admin-link)",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: (autoMode || !currentQuestion) ? "not-allowed" : "pointer"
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
                      disabled={autoMode || questionPhase !== "finished" || !leaderboardShown || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: (autoMode || questionPhase !== "finished" || !leaderboardShown || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "#ccc" : "#4caf50",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: (autoMode || questionPhase !== "finished" || !leaderboardShown || !currentQuestion || !session.current_quiz_set || !session.current_quiz_set.questions || questionIndex >= session.current_quiz_set.questions.length - 1) ? "not-allowed" : "pointer"
                      }}
                      onMouseEnter={(e) => { 
                        if (questionPhase === "finished" && leaderboardShown && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                          e.currentTarget.style.boxShadow = "0 4px 10px rgba(76, 175, 80, 0.4)"; 
                        }
                      }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
                      onMouseDown={(e) => { 
                        if (questionPhase === "finished" && leaderboardShown && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "scale(0.95)"; 
                        }
                      }}
                      onMouseUp={(e) => { 
                        if (questionPhase === "finished" && leaderboardShown && currentQuestion && session.current_quiz_set && session.current_quiz_set.questions && questionIndex < session.current_quiz_set.questions.length - 1) {
                          e.currentTarget.style.transform = "translateY(-2px)"; 
                        }
                      }}
                    >
                      Next Question
                    </button>
                    {questionPhase === "active" && (
                      <button className="button-hover"
                        onClick={() => setQuestionPhase("finished")}
                        disabled={autoMode}
                        style={{
                          padding: "10px 20px",
                          borderRadius: 8,
                          border: "none",
                          background: autoMode ? "#ccc" : "#ffc107",
                          color: "#000",
                          fontWeight: 600,
                          cursor: autoMode ? "not-allowed" : "pointer"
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
                      disabled={autoMode || !hasNextQuizSet()}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: (autoMode || !hasNextQuizSet()) ? "#ccc" : "#ff9800",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: (autoMode || !hasNextQuizSet()) ? "not-allowed" : "pointer"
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

              {/* Chat Box */}
              <div style={{ marginTop: 24 }}>
                <h3 style={{ color: "#333", marginBottom: 16 }}>
                  Chat
                </h3>
                <div style={{
                  border: "1px solid #e0e0e0",
                  borderRadius: 8,
                  padding: 16,
                  maxHeight: 300,
                  overflowY: "auto",
                  background: "#f9f9f9",
                  marginBottom: 12
                }}>
                  {chatMessages.length === 0 ? (
                    <p style={{ textAlign: "center", color: "#666", fontSize: 14 }}>
                      No messages yet
                    </p>
                  ) : (
                    chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        style={{
                          marginBottom: 8,
                          padding: "8px 12px",
                          background: "#fff",
                          borderRadius: 6,
                          border: "1px solid #e0e0e0"
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                          <strong style={{ color: "#333", fontSize: 12 }}>{msg.username}</strong>
                          <span style={{ color: "#999", fontSize: 10 }}>{msg.timestamp}</span>
                        </div>
                        <p style={{ margin: 0, color: "#333", fontSize: 14 }}>{msg.message}</p>
                      </div>
                    ))
                  )}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type a message..."
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      border: "1px solid #e0e0e0",
                      borderRadius: 6,
                      fontSize: 14
                    }}
                  />
                  <button
                    onClick={sendChatMessage}
                    disabled={!newMessage.trim()}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 6,
                      border: "none",
                      background: newMessage.trim() ? "var(--admin-link)" : "#ccc",
                      color: "#fff",
                      fontWeight: 600,
                      cursor: newMessage.trim() ? "pointer" : "not-allowed",
                      fontSize: 14
                    }}
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
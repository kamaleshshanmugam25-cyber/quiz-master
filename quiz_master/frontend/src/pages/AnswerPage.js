import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import LoadingVideo from "../assets/Loading1.mp4";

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
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const timerRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const playerName = sessionStorage.getItem("playerName");

  // Function to fetch leaderboard data
  const fetchLeaderboardData = async () => {
    try {
      const response = await axios.get(apiUrl(`api/session/${sessionCode}/participants/`));
      const participants = response.data;
      
      // Sort participants by score (descending) and then by total_response_time (ascending for tie-break)
      const sortedParticipants = participants.sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        return a.total_response_time - b.total_response_time;
      });
      
      setLeaderboardData(sortedParticipants);
    } catch (error) {
      console.error("Error fetching leaderboard data:", error);
    }
  };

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
          setQuizStarted(true); // Mark quiz as started when first question arrives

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
          // Do not reveal yet; wait for audience to confirm reveal
          setPhase("waiting");
          setCounts(data.counts);
        } else if (data.type === 'correct_revealed') {
          // Audience has shown the correct answer; reveal simultaneously on players
          setPhase('reveal');
          // After 5 seconds, we expect leaderboard next
          setTimeout(() => {
            // If leaderboard_shown comes, that will reset to waiting; otherwise keep state until next event
          }, 5000);
        } else if (data.type === 'graph_update') {
          setCounts(data.counts);
        } else if (data.type === 'next_question') {
          setPhase("waiting");
          setCurrentQuestion(null);
          // Fetch updated leaderboard data when moving to next question
          fetchLeaderboardData();
        } else if (data.type === 'leaderboard_shown') {
          // Leaderboard is visible on audience; transition player back to waiting for next question
          setPhase('waiting');
          // Fetch updated leaderboard data when leaderboard is shown
          fetchLeaderboardData();
        } else if (data.type === 'quiz_ended') {
          navigate(`/result/${sessionCode}`);
        } else if (data.type === 'session_ended' || data.type === 'session_finished') {
          if (wsRef.current) {
            try { wsRef.current.close(1000, 'final'); } catch { }
          }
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

  // Effect to fetch leaderboard data when phase changes to waiting (only after quiz has started)
  useEffect(() => {
    if (phase === "waiting" && quizStarted) {
      fetchLeaderboardData();
    }
  }, [phase, quizStarted]);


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

  const handleAnswerClick = (idx) => handleAnswer(idx);
  const handleAnswerTouch = (idx, e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    handleAnswer(idx);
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

  // Show quiz-in-progress UI if access is denied (unauthorized access to answer page)
  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#8b5cf6] to-[#7c3aed] font-['Inter','Poppins',sans-serif] p-4">
        <div className="bg-white p-8 rounded-[20px] text-center shadow-[0_10px_30px_rgba(0,0,0,0.15)] w-full max-w-[420px]">
          <h2 className="m-0 mb-4 text-[#6a11cb]">
            Quiz in Progress
          </h2>
          <p className="m-0 mb-6 text-[#666] leading-[1.5]">
            The quiz is currently ongoing and cannot accept new participants at this time.
          </p>
          <div className="flex gap-3 flex-col">
            <button
              onClick={() => navigate("/")}
              className="w-full py-[14px] px-6 rounded-2xl border-2 border-[#8b5cf6] bg-white text-[#8b5cf6] font-bold cursor-pointer text-base"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "waiting") {
    // Show initial waiting screen only before quiz starts
    if (!quizStarted) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#6a11cb] to-[#2575fc] font-['Inter','Poppins',sans-serif] p-[4vw]">
          <div className={`responsive-container responsive-card p-[clamp(1rem,2.5vw,1.5rem)] text-center ${wsConnected ? "bg-green-400" : "bg-red-400"}`}>
            <h2 className="m-0 mb-4 text-[#ffffff] font-bold text-[clamp(1.4rem,3.5vw,1.8rem)]">Waiting for Host to Broadcast Quiz</h2>
            <p className="m-0 mb-4 text-[#000000] font-medium text-[clamp(0.95rem,2.2vw,1rem)] leading-[1.5]">
              The host will start the quiz shortly...
            </p>
          </div>
        </div>
      );
    }
  
     // Show leaderboard for all subsequent waiting states after quiz has started
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 mb-6 border border-white/20">
              <h1 className="text-3xl font-bold text-white mb-2">Next Question Loading...</h1>
              <p className="text-white/80 mb-4">Get ready for the next challenge!</p>
              
              {/* Connection Status */}
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${
                wsConnected 
                  ? "bg-green-500/20 text-green-100 border border-green-400/30" 
                  : "bg-orange-500/20 text-orange-100 border border-orange-400/30 animate-pulse"
              }`}>
                <div className={`w-2 h-2 rounded-full ${wsConnected ? "bg-green-400" : "bg-orange-400 animate-ping"}`}></div>
                {wsConnected ? "Live Connection" : "Reconnecting..."}
              </div>
            </div>
          </div>

          {/* Leaderboard */}
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-6 shadow-2xl border border-white/20">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-2">
                🏆 LEADERBOARD
              </h2>
              <div className="w-24 h-1 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full mx-auto"></div>
            </div>

            {leaderboardData.length > 0 ? (
              <div className="space-y-4">
                {/* Top 3 Podium */}
                {leaderboardData.slice(0, 3).map((participant, index) => (
                  <div 
                    key={participant.id} 
                    className={`relative p-6 rounded-2xl border-2 transform hover:scale-105 transition-all duration-300 ${
                      index === 0 ? "bg-gradient-to-r from-yellow-400 to-yellow-500 border-yellow-300 shadow-2xl" :
                      index === 1 ? "bg-gradient-to-r from-gray-400 to-gray-500 border-gray-300 shadow-xl" :
                      "bg-gradient-to-r from-orange-400 to-orange-500 border-orange-300 shadow-lg"
                    } ${participant.username === playerName ? "ring-4 ring-white ring-opacity-50" : ""}`}
                  >
                    {/* Rank Badge */}
                    <div className={`absolute -top-3 -left-3 w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shadow-lg ${
                      index === 0 ? "bg-yellow-600" :
                      index === 1 ? "bg-gray-600" :
                      "bg-orange-600"
                    }`}>
                      {index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉"}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`font-bold text-lg ${
                              index === 0 ? "text-white" :
                              index === 1 ? "text-white" :
                              "text-white"
                            }`}>
                              {participant.username}
                            </span>
                            {participant.username === playerName && (
                              <span className="bg-white/30 text-white text-xs px-2 py-1 rounded-full">You</span>
                            )}
                          </div>
                          <div className={`text-sm ${
                            index === 0 ? "text-yellow-100" :
                            index === 1 ? "text-gray-100" :
                            "text-orange-100"
                          }`}>
                            Joined: {participant.joined_at ? new Date(participant.joined_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}) : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${
                          index === 0 ? "text-white" :
                          index === 1 ? "text-white" :
                          "text-white"
                        }`}>
                          {participant.score}
                        </div>
                        <div className={`text-sm ${
                          index === 0 ? "text-yellow-100" :
                          index === 1 ? "text-gray-100" :
                          "text-orange-100"
                        }`}>
                          Avg response: {participant.total_response_time > 0 ? Math.round(participant.total_response_time / 1000) : 0}s
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Rest of participants */}
                {leaderboardData.slice(3).map((participant, index) => (
                  <div 
                    key={participant.id} 
                    className={`p-4 rounded-xl border-2 transform hover:scale-102 transition-all duration-300 ${
                      participant.username === playerName 
                        ? "bg-gradient-to-r from-purple-100 to-blue-100 border-purple-300 ring-2 ring-purple-400" 
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-sm">
                          {index + 4}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-800 flex items-center gap-2">
                            {participant.username}
                            {participant.username === playerName && (
                              <span className="bg-purple-500 text-white text-xs px-2 py-1 rounded-full">You</span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500">
                            Joined: {participant.joined_at ? new Date(participant.joined_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}) : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-gray-800 text-lg">
                          {participant.score}
                        </div>
                        <div className="text-sm text-gray-500">
                          Avg response: {participant.total_response_time > 0 ? Math.round(participant.total_response_time / 1000) : 0}s
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                  <span className="text-2xl">👥</span>
                </div>
                <p className="text-gray-500 text-lg">No participants found</p>
              </div>
            )}

            {/* Progress Animation - Updated MP4 Video */}
            <div className="mt-8 text-center">
              <div className="inline-flex items-center gap-3 bg-blue-50 rounded-full px-6 py-3 border border-blue-100">
                <video 
                  autoPlay 
                  loop 
                  muted 
                  playsInline
                  className="w-8 h-8 rounded-lg shadow-0 object-cover object-center"
                  style={{ transform: 'scale(1.5)', transformOrigin: 'center' }}
                  src={LoadingVideo}
                >
                  Your browser does not support the video tag.
                </video>
                <span className="text-blue-600 font-semibold text-sm">Preparing next question...</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "question" && currentQuestion) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#6a11cb] to-[#2575fc] p-[4vw] font-['Inter','Poppins',sans-serif]">
        <div className="container p-[clamp(1rem,2.5vw,1.5rem)] bg-white rounded-xl">
          <div className="flex justify-between items-center mb-[clamp(1rem,2.5vw,1.5rem)]">
            <h1 className="m-0 text-[#333] text-[clamp(1.1rem,3vw,1.5rem)]">Question</h1>
            <div className={`text-white py-3 px-[1.1rem] rounded-lg font-semibold text-[clamp(1rem,2.8vw,1.15rem)] ${timeLeft <= 10 ? "bg-[#ff4757]" : "bg-[#4caf50]"}`}>
              {formatTime(timeLeft)}
            </div>
          </div>

          <div className="row bg-[#f8f9ff] border-2 border-[#e0e0e0] rounded-xl p-[clamp(1rem,2.5vw,1.5rem)] mb-[clamp(1rem,2.5vw,1.5rem)]">
            <h2 className="m-0 mb-4 text-[#333] text-[clamp(1rem,2.8vw,1.25rem)]">
              {currentQuestion.text}
            </h2>

            {/* Question image (if present) */}
            {currentQuestion.image && (
              <div style={{
                textAlign: "center",
                marginBottom: 20,
                padding: "16px",
                background: "#fff",
                borderRadius: "12px",
                border: "1px solid #E5E7EB"
              }}>
                <img
                  src={currentQuestion.image}
                  alt="Question"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "300px",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                  }}
                />
              </div>
            )}

            <div className="row g-2 g-md-3">
              {shuffledChoices.map((choice, idx) => (
                <div className="col-12" key={choice.id}>
                  <button
                    onClick={() => handleAnswerClick(idx)}
                    onTouchStart={(e) => handleAnswerTouch(idx, e)}
                    disabled={answered}
                    className={`choice-card w-100 p-4 rounded-xl border-2 border-[#e0e0e0] font-semibold text-left text-[clamp(1rem,2.6vw,1.05rem)] transition-all duration-200 ${answered && selectedChoice === choice.id
                      ? "bg-[var(--admin-border)] text-black cursor-default"
                      : "bg-white text-[#333] cursor-pointer"
                      } ${answered ? "cursor-default" : "cursor-pointer"}`}
                    style={{ width: "100%" }}
                  >
                    <div className="choice-content">
                      {choice.image && (
                        <div className="choice-image">
                          <img
                            src={choice.image}
                            alt={`Choice ${idx + 1}`}
                          />
                        </div>
                      )}
                      <div className="choice-text">
                        <strong style={{ marginRight: 8 }}>{String.fromCharCode(65 + idx)}.</strong>
                        <span>{choice.text}</span>
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>

            {/* Local styles for responsive choice layout */}
            <style>{`
              .choice-card { position: relative; overflow: hidden; }
              .choice-content { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
              .choice-image { width: 100%; text-align: left; }
              .choice-image img { max-width: 100%; max-height: 160px; border-radius: 8px; border: 1px solid #e5e7eb; object-fit: contain; display: block; }
              .choice-text { display: flex; align-items: center; gap: 8px; line-height: 1.4; }
              @media (min-width: 640px) { /* sm */
                .choice-content { flex-direction: row; align-items: center; }
                .choice-image { width: 120px; flex: 0 0 120px; }
                .choice-image img { max-height: 100px; width: 100%; }
              }
            `}</style>
          </div>

          {answered && (
            <div className="bg-[#f1f8e9] border-2 border-[#4caf50] rounded-lg p-[clamp(0.75rem,2vw,1rem)] text-center">
              <p className="m-0 text-[#4caf50] font-semibold text-[clamp(0.95rem,2.4vw,1.05rem)]">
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
    const isCorrect = selectedChoice === correctChoice?.id;

    return (
      <div className="min-h-[125vh] bg-gradient-to-br from-[#6a11cb] to-[#2575fc] p-[4vw] font-['Inter','Poppins',sans-serif]">
        <div className="responsive-container responsive-card p-[clamp(1rem,2.5vw,1.5rem)]">
          <h1 className="m-0 mb-6 text-[#333] text-center">
            Correct Answer
          </h1>

          <div className={`border-2 rounded-xl p-6 text-center ${isCorrect
            ? "bg-[#f1f8e9] border-[#4caf50]"
            : "bg-[#ffe5e5] border-[#ff4d4d]"
            }`}>
            <h2 className="m-0 mb-4 text-[#333] text-[clamp(1rem,2.8vw,1.25rem)]">
              {currentQuestion.text}
            </h2>

          {/* Question image (if present) */}
          {currentQuestion.image && (
            <div style={{
              textAlign: "center",
              marginBottom: 20,
              padding: "16px",
              background: "#fff",
              borderRadius: "12px",
              border: isCorrect ? "1px solid #4caf50" : "1px solid #ff4d4d"
            }}>
              <img
                src={currentQuestion.image}
                alt="Question"
                style={{
                  maxWidth: "100%",
                  maxHeight: "300px",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                }}
              />
            </div>
          )}

            <div className="bg-[#4caf50] text-white py-4 px-5 rounded-lg font-semibold text-lg inline-block">
              {correctChoice?.text}
            </div>

            <div className={`mt-4 font-semibold ${isCorrect ? "text-[#4caf50]" : "text-[#ff4d4d]"}`}>
              {isCorrect ? "✓ Correct!" : "✗ Wrong!"}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
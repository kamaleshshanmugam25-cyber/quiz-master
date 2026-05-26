import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl, wsUrl } from "../config";
import { useProfile } from "../context/ProfileContext";
import { AVATARS } from "../assets/Avatar";
import rocketGif from "../assets/rocket.gif";

const randomIndex = (maxExclusive) => {
  if (
    typeof window !== "undefined" &&
    window.crypto &&
    typeof window.crypto.getRandomValues === "function"
  ) {
    const values = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;

    do {
      window.crypto.getRandomValues(values);
    } while (values[0] >= limit);

    return values[0] % maxExclusive;
  }

  return Math.floor(Math.random() * maxExclusive);
};

const shuffleChoices = (choices = []) => {
  const seenChoiceIds = new Set();
  const shuffled = choices.reduce((uniqueChoices, choice, originalIndex) => {
    const choiceKey = choice?.id ?? `${choice?.text || ""}-${originalIndex}`;
    if (seenChoiceIds.has(choiceKey)) return uniqueChoices;
    seenChoiceIds.add(choiceKey);
    uniqueChoices.push({ ...choice, originalIndex });
    return uniqueChoices;
  }, []);

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const mapping = {};
  shuffled.forEach((choice, shuffledIndex) => {
    mapping[shuffledIndex] = choice.id;
  });

  return { shuffled, mapping };
};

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
  const profile = useProfile();
  const [profileRerenderTick, setProfileRerenderTick] = useState(0);
  const [currentUsername, setCurrentUsername] = useState("");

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

  // Get current username helper
  const getCurrentUsername = () => {
    try {
      const key = `playerName_${String(sessionCode || "").trim()}`;
      const fromScopedLocal = localStorage.getItem(key);
      const fromScopedSession = sessionStorage.getItem(key);
      const fromGenericLocal = localStorage.getItem("playerName");
      const fromGenericSession = sessionStorage.getItem("playerName");
      return (fromScopedLocal || fromScopedSession || fromGenericLocal || fromGenericSession || "").trim();
    } catch {
      return "";
    }
  };

  // Get user profile data helper (matches pattern from ResultPage and AudienceDisplay)
  const getUserProfileData = (username, avatarId = 0) => {
    const current = getCurrentUsername();
    const v = (typeof window !== "undefined" && localStorage.getItem("profile_version")) || "0";
    const session = String(sessionCode || "").trim();

    // Only attempt to read local custom image for the current device's user
    if (String(username) === String(current)) {
      // First check ProfileContext state (most up-to-date)
      if (profile?.profileImage) {
        return { type: "image", src: profile.profileImage };
      }

      // Then check storage keys (in order of specificity)
      const storageKeys = [
        `profileImage_${session}_${current}`,
        `profileImage_${session}`,
        "profileImage"
      ];

      for (const key of storageKeys) {
        try {
          const dataUrl = sessionStorage.getItem(key) || localStorage.getItem(key);
          if (dataUrl) return { type: "image", src: dataUrl };
        } catch {}
      }

      // If no image, use avatar from context or provided avatarId
      const finalAvatarId = profile?.selectedAvatar ?? avatarId ?? 0;
      return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(finalAvatarId || 0) % AVATARS.length]}?v=${v}` };
    }

    // For other users, use their avatar_id
    return { type: "avatar", src: `${process.env.PUBLIC_URL}${AVATARS[(avatarId || 0) % AVATARS.length]}?v=${v}` };
  };

  // Initialize current username
  useEffect(() => {
    const username = getCurrentUsername();
    setCurrentUsername(username);
  }, [sessionCode]);

  // Listen for profile updates
  useEffect(() => {
    const handleProfileUpdated = () => {
      setProfileRerenderTick((v) => v + 1);
    };
    window.addEventListener("profile:updated", handleProfileUpdated);
    return () => window.removeEventListener("profile:updated", handleProfileUpdated);
  }, []);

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
    if (originalChoiceId === undefined || originalChoiceId === null) return;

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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
        <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-8 text-center shadow-2xl border border-white/20 w-full max-w-md">
          <div className="w-20 h-20 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            <span className="text-2xl">🔒</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-3">
            Access Restricted
          </h2>
          <p className="text-gray-600 mb-6 leading-relaxed">
            {accessMessage}
          </p>
          <button
            onClick={() => navigate("/")}
            className="w-full py-4 px-6 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-semibold rounded-2xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  if (phase === "waiting") {
    // Show initial waiting screen only before quiz starts
    if (!quizStarted) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-8 text-center shadow-2xl border border-white/20 max-w-md w-full">
            <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${wsConnected ? "bg-green-100" : "bg-orange-100 animate-pulse"}`}>
              <span className="text-2xl">{wsConnected ? "📡" : "⏳"}</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-3">
              {wsConnected ? "Ready to Play!" : "Connecting..."}
            </h2>
            <p className="text-gray-600 mb-2">
              {wsConnected 
                ? "Waiting for the host to start the quiz..." 
                : "Establishing connection to the game..."}
            </p>
            <div className="mt-6">
              <div className="flex space-x-2 justify-center">
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Show leaderboard for all subsequent waiting states after quiz has started
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
        <div className="max-w-4xl mx-auto">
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
                {leaderboardData.slice(0, 3).map((participant, index) => {
                  const profileData = getUserProfileData(participant.username, participant.avatar_id || 0);
                  return (
                    <div 
                      key={participant.id} 
                      className={`relative p-6 rounded-2xl border-2 transform transition-all duration-300 ${
                        index === 0 ? "bg-gradient-to-r from-yellow-500 to-yellow-400 border-yellow-300 shadow-2xl" :
                        index === 1 ? "bg-gradient-to-r from-gray-500 to-gray-400 border-gray-300 shadow-xl" :
                        "bg-gradient-to-r from-orange-500 to-orange-400 border-orange-300 shadow-lg"
                      } ${participant.username === playerName ? "ring-4 ring-blue-600 ring-opacity-50" : ""}`}
                    >
                      {/* Rank Badge */}
                      <div className={`absolute -top-3 -left-3 w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shadow-lg ${
                        index === 0 ? "bg-yellow-500" :
                        index === 1 ? "bg-gray-500" :
                        "bg-orange-500"
                      }`}>
                        {index === 0 ? "1" : index === 1 ? "2" : "3"}
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          {/* Profile Image - Placed BEFORE username */}
                          <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center overflow-hidden border-2 border-white/50 shadow-lg flex-shrink-0">
                            {profileData.type === "image" ? (
                              <img 
                                src={profileData.src} 
                                alt="Profile" 
                                className="w-full h-full object-cover"
                                key={profileRerenderTick}
                              />
                            ) : (
                              <div className="w-10 h-10 flex items-center justify-center">
                                <img 
                                  src={profileData.src} 
                                  alt="Avatar" 
                                  className="w-full h-full object-contain"
                                  key={profileRerenderTick}
                                />
                              </div>
                            )}
                          </div>
                          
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
                  );
                })}

                {/* Rest of participants */}
                {leaderboardData.slice(3).map((participant, index) => {
                  const profileData = getUserProfileData(participant.username, participant.avatar_id || 0);
                  return (
                    <div 
                      key={participant.id} 
                      className={`p-4 rounded-xl border-2 transition-all duration-300 ${
                        participant.username === playerName 
                          ? "bg-gradient-to-r from-purple-100 to-blue-100 border-purple-300 ring-2 ring-purple-400" 
                          : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          {/* Profile Image - Placed BEFORE username */}
                          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center overflow-hidden border-2 border-gray-200 shadow-md flex-shrink-0">
                            {profileData.type === "image" ? (
                              <img 
                                src={profileData.src} 
                                alt="Profile" 
                                className="w-full h-full object-cover"
                                key={profileRerenderTick}
                              />
                            ) : (
                              <div className="w-8 h-8 flex items-center justify-center">
                                <img 
                                  src={profileData.src} 
                                  alt="Avatar" 
                                  className="w-full h-full object-contain"
                                  key={profileRerenderTick}
                                />
                              </div>
                            )}
                          </div>
                          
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
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                  <span className="text-2xl">👥</span>
                </div>
                <p className="text-gray-500 text-lg">No participants found</p>
              </div>
            )}
          </div>
        </div>

        {/* New Rocket Progress Animation */}
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50">
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-4 shadow-2xl border border-white/20">
            <div className="flex items-center gap-4">
              {/* Circular Progress with Rocket */}
              <div className="relative">
                <svg className="w-10 h-10 transform -rotate-90" viewBox="0 0 36 36">
                  {/* Background circle */}
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke="#e6e6e6"
                    strokeWidth="2"
                  />
                  {/* Progress circle */}
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9155"
                    fill="none"
                    stroke="url(#progressGradient)"
                    strokeWidth="2"
                    strokeDasharray="100"
                    strokeDashoffset="0"
                    strokeLinecap="round"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      values="100;0"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  {/* Gradient definition */}
                  <defs>
                    <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#8B5CF6" />
                      <stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                  </defs>
                </svg>
                
                {/* Rocket in center */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 transform rotate-15 animate-float">
                    <img
                      src={rocketGif}
                      alt="Rocket loading"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              </div>

              {/* Text */}
              <div className="text-left">
                <p className="text-sm font-semibold text-gray-700 mb-1">
                  Ready for next question
                </p>
                <p className="text-xs text-gray-500">
                  Waiting for host to continue...
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "question" && currentQuestion) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header Section */}
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-6 mb-6 shadow-2xl border border-white/20">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-800 mb-1">Question Time</h1>
                <p className="text-gray-600">Choose your answer carefully!</p>
              </div>
              <div className={`text-white py-3 px-6 rounded-2xl font-bold text-xl shadow-lg ${
                timeLeft <= 10 
                  ? "bg-gradient-to-r from-red-500 to-red-600 animate-pulse" 
                  : "bg-gradient-to-r from-green-500 to-blue-500"
              }`}>
                ⏱ {formatTime(timeLeft)}
              </div>
            </div>
          </div>

          {/* Question Card */}
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-8 shadow-2xl border border-white/20 mb-6">
            <div className="text-center mb-6">
              <h2 className="text-3xl font-bold text-gray-800 leading-tight">
                {currentQuestion.text}
              </h2>
            </div>

            {/* Question image (if present) */}
            {currentQuestion.image && (
              <div className="text-center mb-8 p-6 bg-gray-50 rounded-2xl border-2 border-gray-200">
                <img
                  src={currentQuestion.image}
                  alt="Question"
                  className="max-w-full max-h-80 rounded-xl shadow-lg mx-auto"
                />
              </div>
            )}

            {/* Choices Grid */}
            <div className="grid gap-4">
              {shuffledChoices.map((choice, idx) => {
                const isSelected = selectedChoice === choice.id;
                return (
                  <button
                    key={choice.id}
                    onClick={() => handleAnswerClick(idx)}
                    onTouchStart={(e) => handleAnswerTouch(idx, e)}
                    disabled={answered}
                    className={`p-6 rounded-2xl border-2 text-left transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] ${
                      answered && isSelected
                        ? "bg-gradient-to-r from-purple-500 to-blue-500 text-white border-transparent shadow-xl"
                        : "bg-white text-gray-800 border-gray-200 hover:border-purple-300 hover:shadow-lg"
                    } ${answered ? "cursor-default" : "cursor-pointer"}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      {choice.image && (
                        <div className="sm:w-32 sm:flex-shrink-0">
                          <img
                            src={choice.image}
                            alt={`Choice ${idx + 1}`}
                            className="w-full h-24 object-cover rounded-lg border border-gray-200"
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-4 flex-1">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                          answered && isSelected
                            ? "bg-white/20 text-white border border-white/30"
                            : "bg-gray-100 text-gray-700 border border-gray-300"
                        }`}>
                          {String.fromCharCode(65 + idx)}
                        </div>
                        <span className="text-lg font-semibold leading-relaxed">
                          {choice.text}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Answer Status */}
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
              padding: 20,
              backgroundColor: "#f8f9fa",
              borderRadius: 16,
              border: "2px solid #e9ecef"
            }}>
              <img
                src={currentQuestion.image}
                alt="Question"
                style={{
                  maxWidth: "100%",
                  maxHeight: 320,
                  borderRadius: 12,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                }}
              />
            </div>
          )}

          <div className="grid gap-4">
            {shuffledChoices.map((choice, idx) => {
              const isThisCorrect = choice.is_correct;
              const wasSelected = selectedChoice === choice.id;

              return (
                <div
                  key={choice.id}
                  className={`p-6 rounded-2xl border-2 text-left ${
                    isThisCorrect
                      ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white border-transparent shadow-xl"
                      : wasSelected
                      ? "bg-gradient-to-r from-red-500 to-pink-500 text-white border-transparent shadow-xl"
                      : "bg-white text-gray-800 border-gray-200"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    {choice.image && (
                      <div className="sm:w-32 sm:flex-shrink-0">
                        <img
                          src={choice.image}
                          alt={`Choice ${idx + 1}`}
                          className="w-full h-24 object-cover rounded-lg border border-white/30"
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-4 flex-1">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
                        isThisCorrect
                          ? "bg-white/20 text-white border border-white/30"
                          : wasSelected
                          ? "bg-white/20 text-white border border-white/30"
                          : "bg-white/20 text-white border border-white/30"
                      }`}>
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <span className="text-lg font-semibold leading-relaxed">
                        {choice.text}
                      </span>
                    </div>
                    {isThisCorrect && (
                      <div className="text-2xl">✅</div>
                    )}
                    {wasSelected && !isThisCorrect && (
                      <div className="text-2xl">❌</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`mt-6 p-4 rounded-xl text-center ${
            isCorrect ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}>
            <p className="m-0 font-semibold text-lg">
              {isCorrect ? "🎉 Correct! Well done!" : "❌ Incorrect. Better luck next time!"}
            </p>
          </div>
        </div>
      </div>
    </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-700 p-4">
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-8 text-center shadow-2xl border border-white/20 max-w-md w-full">
        <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
          <span className="text-2xl">⏳</span>
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-3">
          Waiting for Next Question
        </h2>
        <p className="text-gray-600 mb-6">
          Please wait while the host prepares the next question...
        </p>
        <div className="flex space-x-2 justify-center">
          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
          <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
        </div>
      </div>
      <style>{`/* Add these styles to your global CSS */
@keyframes float {
  0%, 100% {
    transform: translateY(0) rotate(45deg);
  }
  50% {
    transform: translateY(-10px) rotate(45deg);
  }
}

.animate-float {
  animation: float 2s ease-in-out infinite;
}

/* Progress animation styles */
.progress-ring {
  transform: rotate(-90deg);
}

.progress-ring__circle {
  transition: stroke-dashoffset 0.35s;
  transform: rotate(90deg);
  transform-origin: 50% 50%;
}`}</style>
    </div>
  );
}

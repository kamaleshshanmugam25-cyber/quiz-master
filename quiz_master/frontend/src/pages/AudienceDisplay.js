import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { QRCode } from "react-qrcode-logo";

export default function AudienceDisplay() {
  const { sessionCode } = useParams();
  const [participants, setParticipants] = useState([]);
  const [phase, setPhase] = useState("lobby"); // lobby, question, answers, correct, leaderboard, final
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [counts, setCounts] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [newPlayers, setNewPlayers] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [finalResults, setFinalResults] = useState([]);
  const [session, setSession] = useState(null);
  const deadlineRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);
  const previousParticipantsRef = useRef([]);

  const computeTimeLeft = () => {
    if (!deadlineRef.current) return 0;
    const diff = Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000));
    return diff;
  };

  // Calculate positions for circular layout
  const calculatePosition = (index, total, radius = 200) => {
    if (total === 1) return { x: 0, y: 0 };
    
    const angle = (index * 2 * Math.PI) / total - Math.PI / 2;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    };
  };

  // Generate random background colors for avatars
  const avatarColors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
    '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D7BDE2'
  ];

  const getAvatarColor = (index) => {
    return avatarColors[index % avatarColors.length];
  };

  // Handle new player animations
  useEffect(() => {
    const currentUsernames = participants.map(p => p.username);
    const previousUsernames = previousParticipantsRef.current.map(p => p.username);
    
    // Find new players
    const newPlayerUsernames = currentUsernames.filter(username => 
      !previousUsernames.includes(username)
    );
    
    if (newPlayerUsernames.length > 0) {
      const newPlayerObjects = newPlayerUsernames.map(username => ({
        username,
        id: Date.now() + Math.random(),
        timestamp: Date.now()
      }));
      
      setNewPlayers(prev => [...prev, ...newPlayerObjects]);
      
      // Remove from newPlayers after 5 seconds
      setTimeout(() => {
        setNewPlayers(prev => prev.filter(player => 
          !newPlayerUsernames.includes(player.username)
        ));
      }, 5000);
    }
    
    previousParticipantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    const fetchParticipants = async () => {
      try {
        const r = await axios.get(`http://localhost:8000/api/session/${sessionCode}/participants/`);
        setParticipants(r.data || []);
      } catch {}
    };

    const fetchLeaderboard = async () => {
      try {
        const r = await axios.get(`http://localhost:8000/api/session/${sessionCode}/participants/`);
        const sortedParticipants = r.data.sort((a, b) => b.score - a.score);
        setLeaderboard(sortedParticipants);
      } catch {}
    };

    const fetchFinalResults = async () => {
      try {
        const [sessionResponse, participantsResponse] = await Promise.all([
          axios.get(`http://localhost:8000/api/session/${sessionCode}/`),
          axios.get(`http://localhost:8000/api/session/${sessionCode}/participants/`)
        ]);
        
        setSession(sessionResponse.data);
        const sortedParticipants = participantsResponse.data.sort((a, b) => b.score - a.score);
        setFinalResults(sortedParticipants);
      } catch (error) {
        console.error("Failed to load final results:", error);
      }
    };

    const connect = () => {
      if (isConnectingRef.current) return;
      isConnectingRef.current = true;
      const ws = new WebSocket(`ws://localhost:8000/ws/quiz/${sessionCode}/`);
      ws.onopen = () => {
        isConnectingRef.current = false;
      };
      ws.onmessage = (event) => {
        let data = null;
        try {
          if (typeof event.data === "string" && event.data.trim() !== "") data = JSON.parse(event.data);
          else if (typeof event.data === "object" && event.data) data = event.data;
        } catch { return; }
        if (!data || typeof data !== "object") return;

        if (data.type === "lobby_update") {
          setParticipants((data.participants || []).map(u => ({ username: u, score: 0 })));
        } else if (data.type === "question") {
          setCurrentQuestion(data.question);
          setCounts({});
          setPhase("question");
          deadlineRef.current = Date.now() + (Number(data.expires_in) || 5) * 1000;
          setTimeLeft(computeTimeLeft());
        } else if (data.type === "graph_update") {
          setCounts(data.counts || {});
        } else if (data.type === "question_closed") {
          setCounts(data.counts || {});
          setPhase("answers");
          
          // After 5 seconds, show correct answers
          setTimeout(() => {
            setPhase("correct");
          }, 5000);
          
          // After 10 seconds, show leaderboard
          setTimeout(() => {
            setPhase("leaderboard");
            fetchLeaderboard();
          }, 10000);
        } else if (data.type === "next_question") {
          // Don't change phase - stay on leaderboard until question is broadcasted
          // The next_question message just indicates the host moved to next question
          // but hasn't broadcasted it yet
        } else if (data.type === "next_quiz_set") {
          // Don't change phase - stay on leaderboard until question is broadcasted
          // The next_quiz_set message just indicates the host moved to next quiz set
          // but hasn't broadcasted a question yet
        } else if (data.type === "quiz_ended") {
          setPhase("final");
          fetchFinalResults();
        }
      };
      ws.onclose = () => {
        isConnectingRef.current = false;
        setTimeout(connect, 1000);
      };
      wsRef.current = ws;
    };

    connect();
    fetchParticipants();
    const pInt = setInterval(fetchParticipants, 3000);
    const tInt = setInterval(() => setTimeLeft(computeTimeLeft()), 250);
    return () => { clearInterval(pInt); clearInterval(tInt); if (wsRef.current) wsRef.current.close(1000, "leaving"); };
  }, [sessionCode]);

  const formatTime = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

  const renderGraph = () => {
    if (!currentQuestion) return null;
    
    const total = Object.values(counts).reduce((a,b)=>a+b,0) || 1;
    
    return (
      <div style={{ display:"grid", gap: 12 }}>
        {currentQuestion.choices.map((c, idx) => {
          const v = counts[c.id] || 0;
          const pct = Math.round((v/total)*100);
          const isCorrect = c.is_correct;
          
          let barColor = "#8B5CF6";
          let borderColor = "#E5E7EB";
          
          if (phase === "correct" || phase === "leaderboard") {
            if (isCorrect) {
              barColor = "#10B981";
              borderColor = "#10B981";
            } else {
              barColor = "#EF4444";
              borderColor = "#EF4444";
            }
          }
          
          return (
            <div key={c.id} style={{ 
              border: `2px solid ${borderColor}`, 
              borderRadius: 12, 
              padding: 16,
              background: phase === "correct" || phase === "leaderboard" ? "#FAFAFA" : "#fff"
            }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontWeight: 600, fontSize: "1.1rem" }}>
                    {String.fromCharCode(65 + idx)}. {c.text}
                  </span>
                  {c.image && (
                    <img 
                      src={c.image} 
                      alt={`Choice ${idx + 1}`} 
                      style={{ 
                        maxWidth: "30px", 
                        maxHeight: "30px", 
                        borderRadius: "4px",
                        border: "1px solid #e0e0e0"
                      }} 
                    />
                  )}
                </div>
                <span style={{ fontWeight: 600, fontSize: "1.1rem" }}>
                  {v} votes • {pct}%
                </span>
              </div>
              <div style={{ background:"#E5E7EB", borderRadius: 8, height: 16 }}>
                <div style={{ 
                  width:`${pct}%`, 
                  height:"100%", 
                  background: barColor, 
                  borderRadius: 8,
                  transition: "all 0.5s ease"
                }} />
              </div>
              {(phase === "correct" || phase === "leaderboard") && isCorrect && (
                <div style={{ 
                  textAlign: "center", 
                  marginTop: 8, 
                  color: "#10B981", 
                  fontWeight: 700,
                  fontSize: "1rem"
                }}>
                  ✓ CORRECT ANSWER
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderLeaderboard = () => {
    return (
      <div style={{ 
        border: "3px solid #10B981", 
        borderRadius: 20, 
        padding: 24, 
        background: "#F0FDF4" 
      }}>
        <h3 style={{ 
          marginTop: 0, 
          color: "#10B981", 
          fontSize: "1.6rem", 
          fontWeight: "700",
          textAlign: "center",
          marginBottom: 20
        }}>
          🏆 LEADERBOARD
        </h3>
        
        {leaderboard.length === 0 ? (
          <div style={{ textAlign: "center", color: "#6B7280", fontSize: "1.1rem" }}>
            No participants yet
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {leaderboard.slice(0, 10).map((participant, index) => (
              <div
                key={participant.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "16px 20px",
                  borderRadius: 12,
                  background: index === 0 ? "#FEF3C7" : "#fff",
                  border: index === 0 ? "2px solid #F59E0B" : "1px solid #E5E7EB"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: index === 0 ? "#F59E0B" : "#8B5CF6",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 600,
                    fontSize: 18
                  }}>
                    {index + 1}
                  </div>
                  <div>
                    <div style={{
                      fontWeight: 600,
                      color: "#333",
                      fontSize: 18
                    }}>
                      {participant.username}
                    </div>
                    <div style={{
                      color: "#666",
                      fontSize: 14
                    }}>
                      Joined: {new Date(participant.joined_at).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{
                    fontWeight: 700,
                    color: "#333",
                    fontSize: 24
                  }}>
                    {participant.score} pts
                  </div>
                  <div style={{
                    color: "#666",
                    fontSize: 12
                  }}>
                    Avg response: {participant.total_response_time > 0 ? 
                      Math.round(participant.total_response_time / 1000) + 's' : 'N/A'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderFinalResults = () => {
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
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <h1 style={{ margin: "0 0 8px 0", color: "#333" }}>Final Results</h1>
            
            {session?.finished && (
              <p style={{ margin: 0, color: "#666" }}>
                Quiz session completed
              </p>
            )}
          </div>

          <div style={{
            border: "2px solid #e0e0e0",
            borderRadius: 12,
            padding: 24,
            marginBottom: 24
          }}>
            <h2 style={{ margin: "0 0 20px 0", color: "#333" }}>
              Final Rankings
            </h2>
            
            {finalResults.length === 0 ? (
              <div style={{
                textAlign: "center",
                padding: 40,
                color: "#666",
                fontSize: 16
              }}>
                No participants found
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {finalResults.map((participant, index) => (
                  <div
                    key={participant.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "16px 20px",
                      borderRadius: 8,
                      background: index === 0 ? "#fff3cd" : "#f8f9ff",
                      border: index === 0 ? "2px solid #ffc107" : "1px solid #e0e0e0"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                      <div style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        background: index === 0 ? "#ffc107" : "#6a11cb",
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 600,
                        fontSize: 18
                      }}>
                        {index + 1}
                      </div>
                      <div>
                        <div style={{
                          fontWeight: 600,
                          color: "#333",
                          fontSize: 18
                        }}>
                          {participant.username}
                        </div>
                        <div style={{
                          color: "#666",
                          fontSize: 14
                        }}>
                          Joined: {new Date(participant.joined_at).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{
                        fontWeight: 700,
                        color: "#333",
                        fontSize: 24
                      }}>
                        {participant.score} pts
                      </div>
                      <div style={{
                        color: "#666",
                        fontSize: 12
                      }}>
                        Avg response: {participant.total_response_time > 0 ? 
                          Math.round(participant.total_response_time / 1000) + 's' : 'N/A'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Final Results Screen - Full screen overlay
  if (phase === "final") {
    return renderFinalResults();
  }

  return (
    <div style={{ 
      minHeight:"100vh", 
      background:"#8B5CF6", 
      padding:20,
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
    }}>
      <div style={{ 
        maxWidth:1200, 
        margin:"0 auto", 
        background:"#fff", 
        borderRadius:24, 
        padding:32, 
        boxShadow:"0 20px 40px rgba(0,0,0,0.15)" 
      }}>
        {/* Header with Session ID and QR Code - Only show in lobby phase */}
        {phase === "lobby" && (
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
            <div>
              <h1 style={{ margin:0, color:"#8B5CF6", fontSize: "2.2rem", fontWeight: "700" }}>Audience Display</h1>
              <div style={{ color:"#6B7280", fontSize: "1.1rem" }}>Session ID: <strong style={{ color: "#8B5CF6" }}>{sessionCode}</strong></div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <QRCode value={`${window.location.origin}/join?code=${sessionCode}`} size={100} />
              <div style={{ fontSize:12, color:"#6B7280" }}>Scan to join</div>
            </div>
          </div>
        )}

        <div style={{ display:"grid", gridTemplateColumns: phase === "lobby" ? "2fr 1fr" : "1fr", gap:32 }}>
          <div>
            

            {/* Question Phase - Show live voting */}
            {phase === "question" && currentQuestion && (
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                  <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600" }}>
                    Live Voting
                  </h2>
                  <div style={{ 
                    background: timeLeft <= 1 ? "#EF4444" : "#10B981", 
                    color:"#fff", 
                    padding:"12px 20px", 
                    borderRadius:12, 
                    fontWeight:700,
                    fontSize: "1.1rem"
                  }}>
                    {formatTime(timeLeft)}
                  </div>
                </div>
                <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                  
                  {/* Display question image if available */}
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
                  
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Answers Phase - Show results without highlighting */}
            {phase === "answers" && currentQuestion && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Question Results
                </h2>
                <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                  
                  {/* Display question image if available */}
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
                  
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Correct Phase - Show results with correct answer highlighted */}
            {phase === "correct" && currentQuestion && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Correct Answer Revealed
                </h2>
                <div style={{ border:"3px solid #10B981", borderRadius:20, padding:24, background: "#F0FDF4" }}>
                  <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>
                    {currentQuestion.text}
                  </h3>
                  
                  {/* Display question image if available */}
                  {currentQuestion.image && (
                    <div style={{ 
                      textAlign: "center", 
                      marginBottom: 20,
                      padding: "16px",
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #10B981"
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
                  
                  {renderGraph()}
                </div>
              </div>
            )}

            {/* Leaderboard Phase - Show leaderboard */}
            {phase === "leaderboard" && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Waiting for Next Question
                </h2>
                {renderLeaderboard()}
              </div>
            )}

            {/* Fallback - If phase is not recognized, show leaderboard */}
            {phase !== "lobby" && phase !== "question" && phase !== "answers" && phase !== "correct" && phase !== "leaderboard" && (
              <div>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600", marginBottom: 20 }}>
                  Waiting for Next Question
                </h2>
                {renderLeaderboard()}
              </div>
            )}
          </div>

          {/* Joined Participants - Only show in lobby phase */}
          {phase === "lobby" && (
            <div>
              <h3 style={{ color:"#374151", marginTop:0, fontSize: "1.4rem", fontWeight: "600", marginBottom: 20 }}>Joined Players ({participants.length})</h3>
              
              {/* Players Circle */}
              <div style={{
                border: "3px solid #F3F4F6",
                borderRadius: 20,
                padding: 32,
                background: "#FAFAFA",
                position: "relative",
                height: "400px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                {/* VS Logo - Always centered */}
                <div style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  zIndex: 5,
                  background: "#000",
                  color: "#fff",
                  width: 80,
                  height: 80,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "1.8rem",
                  boxShadow: "0 6px 16px rgba(0,0,0,0.3)",
                  border: "4px solid #fff"
                }}>
                  <div style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    height: "100%"
                  }}>
                    <span style={{ position: "absolute", left: "25%", top: "50%", transform: "translateY(-50%)" }}>V</span>
                    <span style={{ position: "absolute", right: "25%", top: "50%", transform: "translateY(-50%)" }}>S</span>
                    <div style={{
                      position: "absolute",
                      width: "2px",
                      height: "60%",
                      background: "#fff",
                      transform: "rotate(20deg)"
                    }}></div>
                  </div>
                </div>
                
                (
                  <>
                    {/* Regular players */}
                    {participants.map((p, index) => {
                      const position = calculatePosition(index, participants.length, 150);
                      return (
                        <div
                          key={p.id || `${p.username}-${index}`}
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
                            transition: "all 0.3s ease"
                          }}
                        >
                          <div style={{
                            background: getAvatarColor(index),
                            color: "#fff",
                            width: 50,
                            height: 50,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 6px auto",
                            fontWeight: "700",
                            fontSize: "1rem",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                            border: "2px solid #fff"
                          }}>
                            {p.username.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ 
                            textAlign: "center",
                            fontWeight: "600", 
                            color: "#374151",
                            fontSize: "0.8rem",
                            maxWidth: "70px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap"
                          }}>
                            {p.username}
                          </div>
                        </div>
                      );
                    })}

                    {/* Animated new players */}
                    {newPlayers.map((player) => {
                      const position = calculatePosition(
                        participants.length + newPlayers.indexOf(player), 
                        participants.length + newPlayers.length, 
                        150
                      );
                      
                      return (
                        <div
                          key={player.id}
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px))`,
                            animation: "fadeInOut 5s ease-in-out forwards",
                            zIndex: 10
                          }}
                        >
                          <div style={{
                            background: "#10B981",
                            color: "#fff",
                            width: 50,
                            height: 50,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            margin: "0 auto 6px auto",
                            fontWeight: "700",
                            fontSize: "1rem",
                            boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
                            border: "2px solid #fff"
                          }}>
                            {player.username.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ 
                            textAlign: "center",
                            fontWeight: "600", 
                            color: "#10B981",
                            fontSize: "0.8rem",
                            maxWidth: "70px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap"
                          }}>
                            {player.username}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )
              </div>

              {/* CSS for fade-in/fade-out animation */}
              <style>{`
                @keyframes fadeInOut {
                  0% {
                    opacity: 0;
                    transform: scale(0.8);
                  }
                  10% {
                    opacity: 1;
                    transform: scale(1);
                  }
                  80% {
                    opacity: 1;
                    transform: scale(1);
                  }
                  100% {
                    opacity: 0;
                    transform: scale(0.8);
                  }
                }
              `}</style>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


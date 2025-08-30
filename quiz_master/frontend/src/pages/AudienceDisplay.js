import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { QRCode } from "react-qrcode-logo";

export default function AudienceDisplay() {
  const { sessionCode } = useParams();
  const [participants, setParticipants] = useState([]);
  const [phase, setPhase] = useState("waiting"); // waiting, question, reveal, scoreboard
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [counts, setCounts] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [newPlayers, setNewPlayers] = useState([]); // Track new players for animations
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
        id: Date.now() + Math.random(), // Unique ID for animation tracking
        timestamp: Date.now()
      }));
      
      setNewPlayers(prev => [...prev, ...newPlayerObjects]);
      
      // Remove from newPlayers after 5 seconds (fade-out)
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
          setPhase("reveal");
          // Move to scoreboard after 10s
          setTimeout(() => setPhase("scoreboard"), 10000);
        } else if (data.type === "quiz_ended") {
          setPhase("scoreboard");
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
    // During the question: show only option letters (A, B, C, ...) with bars
    if (phase === "question") {
      const total = Object.values(counts).reduce((a,b)=>a+b,0) || 1;
      return (
        <div style={{ display:"grid", gap: 8 }}>
          {currentQuestion.choices.map((c, idx) => {
            const v = counts[c.id] || 0;
            const pct = Math.round((v/total)*100);
            return (
              <div key={c.id}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                  <span style={{ fontWeight:600 }}>{String.fromCharCode(65 + idx)}</span>
                  <span>{v} votes • {pct}%</span>
                </div>
                <div style={{ background:"#eee", borderRadius:6, height:12 }}>
                  <div style={{ width:`${pct}%`, height:"100%", background:"#8B5CF6", borderRadius:6 }} />
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    // After timer ends (reveal/scoreboard): show the correct answer with label and text
    if (phase === "reveal") {
      const correct = currentQuestion.choices.find(ch => ch.is_correct);
      if (!correct) return null;
      const idx = currentQuestion.choices.findIndex(ch => ch.id === correct.id);
      const label = `${String.fromCharCode(65 + idx)}. ${correct.text}`;
      return (
        <div style={{ border:"2px solid #4caf50", background:"#f1f8e9", borderRadius:12, padding:20, textAlign:"center" }}>
          <h3 style={{ marginTop:0, color:"#333" }}>Correct Answer</h3>
          <div style={{ display:"inline-block", background:"#4caf50", color:"#fff", padding:"10px 16px", borderRadius:8, fontWeight:700 }}>
            {label}
          </div>
        </div>
      );
    }

    return null;
  };

  const correctChoice = currentQuestion?.choices?.find(ch => ch.is_correct);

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

        <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:32 }}>
          <div>
            {phase === "waiting" && (
              <div style={{ textAlign:"center", padding:60, border:"3px dashed #E5E7EB", borderRadius:20, background: "#FAFAFA" }}>
                <h2 style={{ marginTop:0, color:"#374151", fontSize: "1.8rem", fontWeight: "600" }}>Waiting for Question</h2>
                <p style={{ color:"#6B7280", fontSize: "1.1rem" }}>The host will broadcast the next question shortly...</p>
              </div>
            )}

            {phase !== "waiting" && (
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                <h2 style={{ margin:0, color:"#374151", fontSize: "1.6rem", fontWeight: "600" }}>
                  {phase === "question" ? "Live Question" : phase === "reveal" ? "Answer Reveal" : "Leaderboard"}
                </h2>
                {phase === "question" && (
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
                )}
              </div>
            )}

            {phase === "question" && currentQuestion && (
              <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600" }}>{currentQuestion.text}</h3>
                {renderGraph()}
              </div>
            )}

            {phase === "reveal" && currentQuestion && (
              <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                {renderGraph()}
              </div>
            )}

            {phase === "scoreboard" && (
              <div style={{ border:"3px solid #E5E7EB", borderRadius:20, padding:24, background: "#FAFAFA" }}>
                <h3 style={{ marginTop:0, color:"#374151", fontSize: "1.4rem", fontWeight: "600" }}>Leaderboard</h3>
                <div style={{ display:"grid", gap:12 }}>
                  {[...participants].sort((a,b)=> (b.score||0)-(a.score||0)).map((p,idx)=> (
                    <div key={p.id || p.username} style={{ 
                      display:"flex", 
                      justifyContent:"space-between", 
                      alignItems:"center", 
                      padding:"16px 20px", 
                      background:"#F3F4F6", 
                      borderRadius:12,
                      border: "2px solid #E5E7EB"
                    }}>
                      <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                        <div style={{ 
                          width:32, 
                          height:32, 
                          borderRadius:"50%", 
                          background:"#8B5CF6", 
                          color:"#fff", 
                          display:"flex", 
                          alignItems:"center", 
                          justifyContent:"center", 
                          fontWeight:700,
                          fontSize: "1rem"
                        }}>
                          {idx+1}
                        </div>
                        <div style={{ fontWeight:700, color: "#374151", fontSize: "1.1rem" }}>{p.username}</div>
                      </div>
                      <div style={{ color:"#6B7280", fontWeight: "600", fontSize: "1.1rem" }}>{p.score || 0} pts</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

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
              
              {participants.length === 0 ? (
                <div style={{ textAlign: "center", color: "#9CA3AF", fontSize: "1.1rem" }}>
                  No participants yet
                </div>
              ) : (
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
              )}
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
        </div>
      </div>
    </div>
  );
}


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
  const deadlineRef = useRef(null);
  const wsRef = useRef(null);
  const isConnectingRef = useRef(false);

  const computeTimeLeft = () => {
    if (!deadlineRef.current) return 0;
    const diff = Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000));
    return diff;
  };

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
                  <div style={{ width:`${pct}%`, height:"100%", background:"#6a11cb", borderRadius:6 }} />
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
    <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#6a11cb,#2575fc)", padding:20 }}>
      <div style={{ maxWidth:1000, margin:"0 auto", background:"#fff", borderRadius:12, padding:24, boxShadow:"0 10px 30px rgba(0,0,0,0.15)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <div>
            <h1 style={{ margin:0, color:"#333" }}>Audience Display</h1>
            <div style={{ color:"#666" }}>Session ID: <strong>{sessionCode}</strong></div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <QRCode value={`${window.location.origin}/join?code=${sessionCode}`} size={100} />
            <div style={{ fontSize:12, color:"#666" }}>Scan to join</div>
          </div>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:24 }}>
          <div>
            {phase === "waiting" && (
              <div style={{ textAlign:"center", padding:40, border:"2px dashed #e0e0e0", borderRadius:12 }}>
                <h2 style={{ marginTop:0, color:"#333" }}>Waiting for Question</h2>
                <p style={{ color:"#666" }}>The host will broadcast the next question shortly...</p>
              </div>
            )}

            {phase !== "waiting" && (
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <h2 style={{ margin:0, color:"#333" }}>
                  {phase === "question" ? "Live Question" : phase === "reveal" ? "Answer Reveal" : "Leaderboard"}
                </h2>
                {phase === "question" && (
                  <div style={{ background: timeLeft <= 1 ? "#ff4757" : "#4caf50", color:"#fff", padding:"8px 14px", borderRadius:8, fontWeight:700 }}>
                    {formatTime(timeLeft)}
                  </div>
                )}
              </div>
            )}

            {phase === "question" && currentQuestion && (
              <div style={{ border:"2px solid #e0e0e0", borderRadius:12, padding:20 }}>
                <h3 style={{ marginTop:0, color:"#333" }}>{currentQuestion.text}</h3>
                {renderGraph()}
              </div>
            )}

            {phase === "reveal" && currentQuestion && (
              <div style={{ border:"2px solid #e0e0e0", borderRadius:12, padding:20 }}>
                {renderGraph()}
              </div>
            )}

            {phase === "scoreboard" && (
              <div style={{ border:"2px solid #e0e0e0", borderRadius:12, padding:20 }}>
                <h3 style={{ marginTop:0, color:"#333" }}>Leaderboard</h3>
                <div style={{ display:"grid", gap:8 }}>
                  {[...participants].sort((a,b)=> (b.score||0)-(a.score||0)).map((p,idx)=> (
                    <div key={p.id || p.username} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 12px", background:"#f8f9ff", borderRadius:8 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <div style={{ width:26, height:26, borderRadius:"50%", background:"#6a11cb", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700 }}>{idx+1}</div>
                        <div style={{ fontWeight:700 }}>{p.username}</div>
                      </div>
                      <div style={{ color:"#666" }}>{p.score || 0} pts</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <h3 style={{ color:"#333", marginTop:0 }}>Joined Players ({participants.length})</h3>
            <div style={{ border:"1px solid #e0e0e0", borderRadius:8, padding:12, maxHeight:420, overflowY:"auto", background:"#fff" }}>
              {participants.length === 0 ? (
                <div style={{ textAlign:"center", color:"#666" }}>No participants yet</div>
              ) : (
                participants.map((p, i) => (
                  <div key={p.id || `${p.username}-${i}`} style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom: i<participants.length-1?"1px solid #f0f0f0":"none" }}>
                    <span style={{ fontWeight:600 }}>{p.username}</span>
                    <span style={{ color:"#666" }}>{p.score || 0} pts</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


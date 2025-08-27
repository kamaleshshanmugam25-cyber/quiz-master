import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import useWebSocket from "../hooks/useWebSocket";
import axios from "axios";

export default function HostActiveQuiz() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
  const { send, setOnMessage } = useWebSocket(wsUrl);
  const [quiz, setQuiz] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [phase, setPhase] = useState("idle"); // idle | playing | reveal | scoreboard | finished
  const timerRef = useRef(null);
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  useEffect(() => {
    setOnMessage((data) => {
      // In this host page we generally broadcast, not consume. But we could react to acknowledgements.
    });
  }, [setOnMessage]);

  useEffect(() => {
    // Load session quiz if needed from backend (optional endpoint not present). For demo, quiz is provided by navigation elsewhere.
  }, []);

  const broadcastQuestion = useCallback((q) => {
    send({ action: "broadcast_question", question: q, expires_in: q.timer_seconds });
  }, [send]);

  const startNext = useCallback(() => {
    if (!quiz || !quiz.questions || quiz.questions.length === 0) return;
    const nextIndex = currentIndex + 1;
    if (nextIndex >= quiz.questions.length) {
      setPhase("finished");
      return;
    }
    setCurrentIndex(nextIndex);
    const q = quiz.questions[nextIndex];
    setPhase("playing");
    broadcastQuestion(q);
    // schedule reveal -> scoreboard -> next
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setPhase("reveal");
      setTimeout(() => {
        setPhase("scoreboard");
        setTimeout(() => {
          startNext();
        }, 10000); // scoreboard 10s
      }, 5000); // reveal 5s
    }, q.timer_seconds * 1000);
  }, [quiz, currentIndex, broadcastQuestion]);

  const endQuiz = () => {
    clearTimeout(timerRef.current);
    setPhase("finished");
  };

  // Placeholder loader: the QuizManagement page should navigate here with an active session and we could fetch the quiz by code
  useEffect(() => {
    const load = async () => {
      try {
        // Optional: implement an endpoint to fetch quiz by session code; for now reuse last chosen quiz in localStorage
        const cached = localStorage.getItem("activeQuizJson");
        if (cached) setQuiz(JSON.parse(cached));
      } catch (e) {}
    };
    load();
  }, []);

  return (
    <div style={{padding:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <h2 style={{margin:0}}>Active Quiz — Session {sessionCode}</h2>
        <div style={{display:"flex",gap:8}}>
          <button onClick={() => navigate(`/result/${sessionCode}`)}>Open Results</button>
          <button onClick={endQuiz} style={{background:"#e53935",color:"#fff",border:"none",padding:"8px 12px",borderRadius:6}}>End Quiz</button>
        </div>
      </div>

      {!quiz && <div>Loading quiz details...</div>}

      {quiz && (
        <div style={{marginTop:16}}>
          <div style={{marginBottom:12,fontWeight:700}}>{quiz.title}</div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}}>
            {quiz.questions.map((q, idx) => (
              <div key={q.id || idx} style={{border:"1px solid #ddd",borderRadius:8,padding:10,minWidth:220}}>
                <div style={{fontWeight:700}}>Q{idx+1}</div>
                <div style={{fontSize:12,color:"#666",marginBottom:6}}>{q.text.slice(0,80)}</div>
                <div style={{fontSize:12}}>Timer: {q.timer_seconds}s</div>
              </div>
            ))}
          </div>

          <div style={{display:"flex",gap:8}}>
            <button disabled={phase!=="idle" && phase!=="scoreboard" && phase!=="finished"} onClick={startNext} style={{padding:"10px 14px",background:"#4caf50",color:"#fff",border:"none",borderRadius:6}}>Start {currentIndex < 0 ? "Quiz" : "Next Question"}</button>
          </div>

          <div style={{marginTop:16}}>
            <div>Phase: {phase}</div>
            {currentIndex>=0 && quiz.questions[currentIndex] && (
              <div style={{marginTop:8}}>
                <div style={{fontWeight:700}}>Current: Q{currentIndex+1}</div>
                <div>{quiz.questions[currentIndex].text}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}



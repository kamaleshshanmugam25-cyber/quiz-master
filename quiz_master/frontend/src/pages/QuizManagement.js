import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export default function QuizManagement() {
  const navigate = useNavigate();
  const [view, setView] = useState("saved");
  const [savedSets, setSavedSets] = useState([]);
  const [startList, setStartList] = useState([]);
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  useEffect(() => {
    const load = async () => {
      try {
        const r = await axios.get("http://localhost:8000/api/quizsets/", {
          headers: { Authorization: `Token ${token}` },
        });
        setSavedSets(r.data || []);
      } catch (e) {
        console.error(e);
        if (e.response?.status === 401 || e.response?.status === 403) navigate("/admin-login");
      }
    };
    load();
  }, [token, navigate]);

  const addToStart = (qs) => {
    if (startList.find((s) => s.id === qs.id)) return;
    setStartList((prev) => [...prev, qs]);
  };

  const removeFromStart = (id) => setStartList((prev) => prev.filter((s) => s.id !== id));

  const startQuiz = async (qs) => {
    try {
      const r = await axios.post(
        "http://localhost:8000/api/create_session/",
        { quiz_id: qs.id },
        { headers: { Authorization: `Token ${token}` } }
      );
      const code = r.data.code;
      navigate(`/admin/active/${code}`);
    } catch (e) {
      alert("Failed to start session");
    }
  };

  return (
    <div style={{padding:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <h2 style={{margin:0}}>Quiz Management</h2>
        <button onClick={()=>navigate("/admin")} style={{padding:"8px 12px"}}>Back to Admin</button>
      </div>

      <div style={{display:"flex",gap:8,marginBottom:16}}>
        <button onClick={()=>setView("saved")} style={{padding:"8px 12px",fontWeight:view==="saved"?700:500}}>Saved Quiz Sets</button>
        <button onClick={()=>setView("start")} style={{padding:"8px 12px",fontWeight:view==="start"?700:500}}>Start Quiz</button>
      </div>

      {view === "saved" && (
        <div>
          {savedSets.length === 0 && <div>No saved quiz sets.</div>}
          {savedSets.map((qs) => (
            <div key={qs.id} style={{border:"1px solid #ddd",borderRadius:8,padding:12,marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div>
                  <div style={{fontWeight:700}}>{qs.title}</div>
                  <div style={{fontSize:12,color:"#666"}}>{qs.questions?.length || 0} questions</div>
                </div>
                <button onClick={()=>addToStart(qs)} style={{padding:"8px 12px"}}>Add to Start</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "start" && (
        <div>
          {startList.length === 0 && <div>No quiz sets added. Add from Saved.</div>}
          {startList.map((qs) => (
            <div key={qs.id} style={{border:"1px solid #ddd",borderRadius:8,padding:12,marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700}}>{qs.title}</div>
                  <div style={{fontSize:12,color:"#666"}}>{qs.questions?.length || 0} questions</div>
                </div>
                <button onClick={()=>startQuiz(qs)} style={{padding:"8px 12px",background:"#4caf50",color:"#fff",border:"none",borderRadius:6}}>Start Quiz</button>
                <button onClick={()=>removeFromStart(qs.id)} style={{padding:"8px 12px"}}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}



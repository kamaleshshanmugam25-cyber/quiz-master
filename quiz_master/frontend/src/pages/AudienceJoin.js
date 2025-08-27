import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export default function AudienceJoin() {
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  const join = async () => {
    if (!username || !code) return alert("Provide name and code");
    try {
      const r = await axios.get(`http://localhost:8000/api/validate-pin/${encodeURIComponent(code)}/`);
      if (r.data?.valid) {
        localStorage.setItem("playerName", username);
        navigate(`/lobby/${encodeURIComponent(code)}`);
      } else {
        alert("Invalid PIN");
      }
    } catch (e) {
      alert("Invalid PIN");
    }
  };

  return (
    <div style={{padding:20}}>
      <h2>Join Quiz</h2>
      <input placeholder="Your name" value={username} onChange={e=>setUsername(e.target.value)} />
      <input placeholder="Session code" value={code} onChange={e=>setCode(e.target.value)} />
      <button onClick={join}>Join</button>
    </div>
  );
}

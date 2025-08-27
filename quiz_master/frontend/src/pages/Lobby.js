import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import useWebSocket from "../hooks/useWebSocket";

export default function Lobby() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
  const { setOnMessage } = useWebSocket(wsUrl);
  const [participants, setParticipants] = useState([]);

  useEffect(() => {
    setOnMessage((data) => {
      if (data.type === "question") {
        navigate(`/answer/${sessionCode}`);
      } else if (data.type === "lobby_update") {
        setParticipants(data.participants || []);
      }
    });
  }, [setOnMessage, navigate, sessionCode]);

  return (
    <div style={{padding:20}}>
      <h2>Lobby — Waiting for host to start</h2>
      <div>Session: <b>{sessionCode}</b></div>
      <h3>Participants</h3>
      <ul>
        {participants.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <div>When the host starts, questions will appear automatically.</div>
    </div>
  );
}



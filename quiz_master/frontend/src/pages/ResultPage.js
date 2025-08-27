import React, { useEffect, useState } from "react";
import useWebSocket from "../hooks/useWebSocket";
import { useParams } from "react-router-dom";

export default function ResultPage() {
  const { sessionCode } = useParams();
  const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
  const { setOnMessage } = useWebSocket(wsUrl);
  const [counts, setCounts] = useState({});
  const [labels, setLabels] = useState([]); // optional: original choice order mapping to A/B/C

  useEffect(() => {
    setOnMessage((data) => {
      if (data.type === "graph_update") {
        setCounts(data.counts);
      } else if (data.type === "question") {
        // prepare labels mapping: we only remember number of choices to render A/B/C...
        setLabels(data.question.choices.map((c, idx) => ({ id: c.id, label: String.fromCharCode(65+idx) })));
      } else if (data.type === "question_closed") {
        setCounts(data.counts);
      }
    });
  }, [setOnMessage]);

  return (
    <div style={{padding:20}}>
      <h2>Results</h2>
      {labels.length === 0 && <div>Waiting for question...</div>}
      <div>
        {labels.map((l, idx) => {
          const count = counts[l.id] || 0;
          return (
            <div key={l.id} style={{margin: "8px 0"}}>
              <div style={{fontWeight:700}}>{l.label}</div>
              <div style={{height:24, background:"#eee", width:"100%"}}>
                <div style={{height:24, width:`${Math.min(100, count*10)}%`, background:"#4caf50"}} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

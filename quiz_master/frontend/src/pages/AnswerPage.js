import React, { useEffect, useState } from "react";
import useWebSocket from "../hooks/useWebSocket";
import { useParams, useSearchParams } from "react-router-dom";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function AnswerPage() {
  const { sessionCode } = useParams();
  const [search] = useSearchParams();
  const name = search.get('name') || `Guest${Math.floor(Math.random()*1000)}`;
  const wsUrl = `ws://localhost:8000/ws/quiz/${sessionCode}/`;
  const { send, setOnMessage } = useWebSocket(wsUrl);
  const [current, setCurrent] = useState(null);
  const [shuffled, setShuffled] = useState([]);
  const [answered, setAnswered] = useState(false);
  const [questionStart, setQuestionStart] = useState(null);

  useEffect(() => {
    setOnMessage((data) => {
      if (data.type === 'question') {
        setCurrent(data.question);
        setShuffled(shuffle(data.question.choices || []));
        setAnswered(false);
        setQuestionStart(Date.now());
      } else if (data.type === 'graph_update') {
        // graph updates (not shown here)
      } else if (data.type === 'question_closed') {
        // can show correct answer
      }
    });
    // announce join
    send({ action: 'join', username: name });
  }, [setOnMessage, send, name]);

  const submit = (choice) => {
    if (answered) return;
    const rt = Date.now() - questionStart;
    send({
      action: 'answer',
      username: name,
      question_id: current.id,
      selected_choice_id: choice.id,
      response_time_ms: rt
    });
    setAnswered(true);
  };

  if (!current) return <div style={{padding:20}}>Waiting for question...</div>;

  return (
    <div style={{padding:20}}>
      <h2>{current.text}</h2>
      <div>
        {shuffled.map((c, i) => (
          <button key={c.id} disabled={answered} onClick={() => submit(c)} style={{display:"block", margin:"8px 0", padding:12}}>
            {String.fromCharCode(65+i)}. {c.text}
          </button>
        ))}
      </div>
      {answered && <div>Answer submitted — wait for next question.</div>}
    </div>
  );
}

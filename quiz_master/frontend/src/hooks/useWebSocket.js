import { useEffect, useRef, useState } from "react";

export default function useWebSocket(url) {
  const wsRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!url) return;
    const ws = new WebSocket(url);
    wsRef.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    return () => {
      try { ws.close(); } catch(e) {}
    };
  }, [url]);

  const send = (obj) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(obj));
    }
  };

  const setOnMessage = (fn) => {
    if (!wsRef.current) return;
    wsRef.current.onmessage = (evt) => {
      try { fn(JSON.parse(evt.data)); } catch(e) {}
    };
  };

  return { send, setOnMessage, connected, ws: wsRef.current };
}

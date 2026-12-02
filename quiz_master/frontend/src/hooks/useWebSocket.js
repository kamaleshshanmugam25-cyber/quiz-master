import { useEffect, useRef, useState, useCallback } from "react";

/**
 * useWebSocket
 *
 * Fixes vs original:
 *  1. Messages that arrive before setOnMessage() is called are QUEUED and
 *     replayed immediately once a handler is registered — this is the root
 *     cause of the "first question invisible" bug.
 *  2. Exponential back-off reconnect (1s → 2s → 4s … capped at 16s).
 *  3. `readyState` exposed so callers can show connecting / open / closed UI.
 *  4. `send()` queues outbound messages while disconnected and flushes on open.
 */
export default function useWebSocket(url) {
  const wsRef          = useRef(null);
  const onMessageRef   = useRef(null);   // latest message handler
  const earlyQueueRef  = useRef([]);     // messages received before handler registered
  const sendQueueRef   = useRef([]);     // outbound messages queued while disconnected
  const isMounted      = useRef(true);
  const retryCountRef  = useRef(0);
  const retryTimerRef  = useRef(null);

  const [connected, setConnected]   = useState(false);
  const [readyState, setReadyState] = useState(WebSocket.CONNECTING);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!url) return;

    let ws;

    const connect = () => {
      if (!isMounted.current) return;

      ws = new WebSocket(url);
      wsRef.current = ws;
      if (isMounted.current) setReadyState(WebSocket.CONNECTING);

      ws.onopen = () => {
        if (!isMounted.current) return;
        retryCountRef.current = 0;
        setConnected(true);
        setReadyState(WebSocket.OPEN);

        // Flush any messages that were send()d while disconnected
        const queued = sendQueueRef.current.splice(0);
        queued.forEach((msg) => {
          try { ws.send(msg); } catch (e) {}
        });
      };

      ws.onmessage = (evt) => {
        let parsed;
        try { parsed = JSON.parse(evt.data); }
        catch (e) { console.warn("WS parse error:", e); return; }

        if (onMessageRef.current) {
          // Flush any previously queued early messages first (FIFO)
          const early = earlyQueueRef.current.splice(0);
          early.forEach((m) => {
            try { onMessageRef.current(m); } catch (e) {}
          });
          try { onMessageRef.current(parsed); } catch (e) {}
        } else {
          // No handler yet — queue the message so it isn't lost
          earlyQueueRef.current.push(parsed);
        }
      };

      ws.onerror = (err) => {
        console.error("WS error:", err);
      };

      ws.onclose = (event) => {
  if (!isMounted.current) return;

  setConnected(false);
  setReadyState(WebSocket.CLOSED);

  // Stop reconnect if intentionally closed
  if (event.code === 1000) return;

  const delay = Math.min(
    1000 * Math.pow(2, retryCountRef.current),
    16000
  );

  retryCountRef.current += 1;

  retryTimerRef.current = setTimeout(connect, delay);
};
    };

    connect();

    return () => {
      clearTimeout(retryTimerRef.current);
      try { ws?.close(1000, "unmount"); } catch (e) {}
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  /**
   * Register the message handler.
   *
   * Call once inside a useEffect (or at component mount).  Any messages that
   * arrived before this call are replayed synchronously so nothing is lost —
   * including the first question broadcast.
   */
  const setOnMessage = useCallback((fn) => {
    onMessageRef.current = fn;

    // Replay queued early messages immediately
    const early = earlyQueueRef.current.splice(0);
    early.forEach((m) => {
      try { fn(m); } catch (e) {}
    });
  }, []);

  /**
   * Send a plain object (serialised to JSON).
   * If the socket is not yet open the message is queued and sent on reconnect.
   */
  const send = useCallback((obj) => {
    const msg = JSON.stringify(obj);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(msg);
    } else {
      // Queue for when the connection opens
      sendQueueRef.current.push(msg);
    }
  }, []);

  /**
   * Clear the early-message queue without processing.
   * Useful if a component unmounts before mounting again (e.g. route change).
   */
  const clearQueue = useCallback(() => {
    earlyQueueRef.current  = [];
    sendQueueRef.current   = [];
  }, []);

  return {
    send,
    setOnMessage,
    clearQueue,
    connected,
    readyState,        // WebSocket.CONNECTING | OPEN | CLOSING | CLOSED
    ws: wsRef.current,
  };
}
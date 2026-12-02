import React, { useCallback, useEffect, useRef, useState } from "react";

const EMOJI_MAP = {
  thumbs_up: "👍",
  heart: "❤️",
  laughing: "😂",
  surprised: "😮",
  sad: "😢",
  angry: "😡",
};

const FlyingEmoji = React.memo(({ emoji, username, id, onComplete, duration = 3000, side = "left", offsetPx = 28, driftPx = 28, rotDeg = 14 }) => {
  const displayEmoji = EMOJI_MAP[emoji] || emoji;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (onCompleteRef.current) onCompleteRef.current(id);
    }, duration + 60);
    return () => clearTimeout(timer);
  }, [id, duration]);

  const edgeStyle =
    side === "right"
      ? { right: `${offsetPx}px` }
      : { left: `${offsetPx}px` };

  return (
    <div
      style={{
        position: "fixed",
        bottom: "18px",
        ...edgeStyle,
        zIndex: 9999,
        pointerEvents: "none",
        userSelect: "none",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
        "--qm-drift": `${driftPx}px`,
        "--qm-rot": `${rotDeg}deg`,
        animation: `qmFlyEmojiUp ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
        willChange: "transform, opacity",
      }}
    >
      <div
        style={{
          fontSize: "2.75rem",
          lineHeight: 1,
          filter: "drop-shadow(0 4px 10px rgba(15, 23, 42, 0.22))",
        }}
      >
        {displayEmoji}
      </div>
      {username && (
        <span
          style={{
            fontSize: 11,
            fontWeight: 800,
            fontFamily: "'DM Sans', sans-serif",
            color: "#172B3A",
            background: "rgba(255, 255, 255, 0.94)",
            border: "1.5px solid #0194B4",
            borderRadius: 99,
            padding: "2px 9px",
            boxShadow: "0 2px 8px rgba(1, 148, 180, 0.18)",
            whiteSpace: "nowrap",
            maxWidth: 110,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {username}
        </span>
      )}
    </div>
  );
});

export const FlyingEmojiContainer = ({ emojis = [], onEmojiComplete }) => {
  const [activeEmojis, setActiveEmojis] = useState([]);
  const seenIdsRef = useRef(new Set());

  const addEmoji = useCallback((emoji, id, username) => {
    const resolvedId = id || Date.now() + Math.random();
    const isNarrow = typeof window !== "undefined" && window.innerWidth < 640;
    const side = Math.random() < 0.5 ? "left" : "right";
    const offsetPx = isNarrow
      ? 12 + Math.round(Math.random() * 44)
      : 20 + Math.round(Math.random() * 88);
    const driftBase = 16 + Math.round(Math.random() * 34);
    const driftPx = side === "right" ? -driftBase : driftBase;
    const rotDeg = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.round(Math.random() * 14));

    const newEmoji = {
      id: resolvedId,
      emoji,
      username: username || "",
      duration: 2600 + Math.round(Math.random() * 800),
      side,
      offsetPx,
      driftPx,
      rotDeg,
    };

    setActiveEmojis((prev) => {
      const next = [...prev, newEmoji];
      return next.length > 24 ? next.slice(next.length - 24) : next;
    });
  }, []);

  const handleEmojiComplete = useCallback(
    (id) => {
      setActiveEmojis((prev) => prev.filter((item) => item.id !== id));
      if (onEmojiComplete) onEmojiComplete(id);
    },
    [onEmojiComplete]
  );

  useEffect(() => {
    if (!emojis.length) return;
    emojis.forEach((item) => {
      if (!item || !item.emoji) return;
      const key = item.id ?? `${item.emoji}-${item.timestamp || ""}`;
      if (seenIdsRef.current.has(key)) return;
      seenIdsRef.current.add(key);
      if (seenIdsRef.current.size > 120) {
        const firstKey = seenIdsRef.current.values().next().value;
        seenIdsRef.current.delete(firstKey);
      }
      addEmoji(item.emoji, item.id, item.username);
    });
  }, [emojis, addEmoji]);

  return (
    <>
      <style>{`
        @keyframes qmFlyEmojiUp {
          0% {
            opacity: 0;
            transform: translate3d(0, 0, 0) scale(0.55) rotate(0deg);
          }
          12% {
            opacity: 1;
            transform: translate3d(calc(var(--qm-drift) * 0.25), -10vh, 0) scale(1.12) rotate(calc(var(--qm-rot) * 0.35));
          }
          75% {
            opacity: 1;
            transform: translate3d(var(--qm-drift), -64vh, 0) scale(1) rotate(var(--qm-rot));
          }
          100% {
            opacity: 0;
            transform: translate3d(calc(var(--qm-drift) * 1.15), -84vh, 0) scale(0.75) rotate(calc(var(--qm-rot) * 1.2));
          }
        }
      `}</style>
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 9999,
          overflow: "hidden",
        }}
      >
        {activeEmojis.map((emojiData) => (
          <FlyingEmoji
            key={emojiData.id}
            emoji={emojiData.emoji}
            username={emojiData.username}
            id={emojiData.id}
            duration={emojiData.duration}
            side={emojiData.side}
            offsetPx={emojiData.offsetPx}
            driftPx={emojiData.driftPx}
            rotDeg={emojiData.rotDeg}
            onComplete={handleEmojiComplete}
          />
        ))}
      </div>
    </>
  );
};

export default FlyingEmoji;

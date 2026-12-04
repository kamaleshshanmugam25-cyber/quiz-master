 import React, { useState, useEffect, useRef } from "react";
  import { useParams, useNavigate } from "react-router-dom";
  import axios from "axios";
  import { apiUrl, wsUrl } from "../config";
  import ReactEmojiButton from "../components/ReactEmojiButton";
  import VideoLoader from "../components/VideoLoader";
  import { useProfile } from "../context/ProfileContext";
  import { AVATARS } from "../assets/Avatar";
  import { QRCodeSVG } from "qrcode.react";
  import { Palette } from "lucide-react";
  import LiveAvatar, { AVATAR_MOODS, usePlayerAvatarMood } from "../components/LiveAvatar";
  import PlayerBackgroundModal from "../components/PlayerBackgroundModal";
  import GameStartCountdown from "../components/GameStartCountdown";
  import {
    getThemeBackgroundStyle,
    getThemeOverlayStyle,
    usePlayerBackgroundTheme,
  } from "../backgroundThemes";
  import {
    mergeParticipants,
    removeParticipant,
    updateParticipantAvatar,
    updateParticipantAvatarUrl,
    upsertParticipant,
  } from "../realtimeParticipants";

  /* ─── Constants ─── */
  const RINGS = [
    { r: 90,  cap: 6,  color: "rgba(1,148,180,",  borderColor: "rgba(1,148,180,0.28)", glowColor: "rgba(1,148,180,0.06)" },
    { r: 158, cap: 10, color: "rgba(244,190,56,", borderColor: "rgba(244,190,56,0.32)", glowColor: "rgba(244,190,56,0.05)" },
    { r: 200, cap: 14, color: "rgba(1,148,180,",  borderColor: "rgba(1,148,180,0.18)", glowColor: "rgba(1,148,180,0.04)" },
  ];
  const PAGE_SIZE = 30;
  const PAGE_MS   = 2500;

  /* ─── Ring layout helper ─── */
  function getPositions(count, arenaSize) {
    const CX = arenaSize / 2;
    const CY = arenaSize / 2;
    const scale = arenaSize / 420;
    const slots = [];
    let left = count;
    for (let ri = 0; ri < RINGS.length && left > 0; ri++) {
      const take = Math.min(left, RINGS[ri].cap);
      for (let j = 0; j < take; j++) slots.push({ ring: ri, idx: j, total: take });
      left -= take;
    }
    return slots.map((s) => {
      const r = RINGS[s.ring].r * scale;
      const startAngle =
        s.ring === 0 ? -Math.PI / 2
        : s.ring === 1 ? -Math.PI / 2 + Math.PI / s.total
        : -Math.PI / 2;
      const a = startAngle + (s.idx / s.total) * Math.PI * 2;
      return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, ring: s.ring };
    });
  }

  /* ─── Rotating dashed-ring canvas ─── */
  function RingCanvas({ arenaSize }) {
    const canvasRef = useRef(null);
    const rafRef    = useRef(null);
    const angleRef  = useRef(0);
    const scale     = arenaSize / 420;

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width  = arenaSize;
      canvas.height = arenaSize;
      const ctx = canvas.getContext("2d");
      const CX  = arenaSize / 2;
      const CY  = arenaSize / 2;
      const draw = () => {
        ctx.clearRect(0, 0, arenaSize, arenaSize);
        RINGS.forEach(({ r, color }, i) => {
          ctx.save();
          ctx.translate(CX, CY);
          ctx.rotate(angleRef.current * (i % 2 === 0 ? 1 : -1) * (1 + i * 0.3));
          ctx.setLineDash([8, 10]);
          ctx.strokeStyle = color + "0.9)";
          ctx.lineWidth   = 1;
          ctx.beginPath();
          ctx.arc(0, 0, r * scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        angleRef.current += 0.004;
        rafRef.current = requestAnimationFrame(draw);
      };
      draw();
      return () => cancelAnimationFrame(rafRef.current);
    }, [arenaSize, scale]);

    return (
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute", top: 0, left: 0,
          width: arenaSize, height: arenaSize,
          pointerEvents: "none", opacity: 0.18,
        }}
      />
    );
  }

  /* ─── Executive Persona Avatar Picker Modal ─── */
  function AvatarPicker({
    currentIndex,
    currentMood = "auto",
    onMoodChange,
    onSelect,
    onClose,
    onGalleryPick,
  }) {
    const fileRef = useRef(null);
    return (
      <div style={{
        position: "fixed", inset: 0, zIndex: 200,
        background: "rgba(15, 23, 42, 0.6)",
        backdropFilter: "blur(8px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
      }}>
        <div
          data-testid="avatar-picker-modal"
          style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 24, padding: "28px 24px",
          maxWidth: 460, width: "100%",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.16)",
          position: "relative",
        }}>
          <button onClick={onClose} aria-label="Close avatar picker" style={{
            position: "absolute", top: 16, right: 16,
            background: "#f1f5f9",
            border: "1px solid #e2e8f0",
            color: "#172B3A", borderRadius: "50%",
            width: 32, height: 32, fontSize: 16,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 700,
          }}>✕</button>
          <div style={{ textAlign: "center", marginBottom: 16 }}>
            <span style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#64748b", fontFamily: "'DM Mono',monospace", fontWeight: 700 }}>
              PROFILE PERSONALIZATION
            </span>
            <h2 style={{ color: "#172B3A", fontFamily: "'DM Sans', sans-serif", fontSize: 22, fontWeight: 800, margin: "6px 0 4px" }}>
              Choose Executive Persona
            </h2>
            <p style={{ color: "#64748b", fontSize: 13, margin: 0 }}>
              Select a live animated avatar or upload your photo
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 }}>
            {AVATARS.map((av, i) => {
              const isSelected = i === currentIndex;
              return (
                <button key={i} type="button" onClick={() => onSelect(i)} style={{
                  border: isSelected ? "2.5px solid #0194B4" : "1.5px solid #e2e8f0",
                  borderRadius: 16,
                  background: isSelected ? "#E6F7FA" : "#ffffff",
                  padding: 6, cursor: "pointer", transition: "all 0.15s ease",
                  transform: isSelected ? "scale(1.05)" : "scale(1)",
                  boxShadow: isSelected ? "0 4px 16px rgba(15, 23, 42, 0.12)" : "0 1px 3px rgba(15, 23, 42, 0.04)",
                  aspectRatio: "1 / 1",
                }}>
                  <LiveAvatar
                    src={`${process.env.PUBLIC_URL}${av}?v=3`}
                    alt={`avatar-${i}`}
                    size={72}
                    seed={i}
                    mood={isSelected ? currentMood : "auto"}
                    variant={isSelected ? "expressive" : "minimal"}
                    showBadge={isSelected}
                    interactive={false}
                  />
                </button>
              );
            })}
          </div>

          {/* Live Avatar Action / Expression Selector */}
          <div
            data-testid="avatar-mood-selector"
            style={{
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              borderRadius: 14,
              padding: "10px 12px",
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, color: "#172B3A", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Live Avatar Action
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {AVATAR_MOODS.map((m) => {
                const active = currentMood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`avatar-mood-${m.id}`}
                    aria-pressed={active}
                    onClick={() => onMoodChange?.(m.id)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 99,
                      border: active ? "1.5px solid #0194B4" : "1px solid #CBD5E1",
                      background: active ? "#0194B4" : "#FFFFFF",
                      color: active ? "#FFFFFF" : "#334155",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onGalleryPick(f); }} />
          <button onClick={() => fileRef.current?.click()} style={{
            width: "100%", background: "#0194B4", color: "#FFFFFF", border: "1px solid #0194B4",
            fontFamily: "'DM Sans', sans-serif",
            fontWeight: 600, fontSize: 14, borderRadius: 9, minHeight: 42, padding: "0 16px",
            cursor: "pointer", boxShadow: "0 4px 12px rgba(1, 148, 180, 0.20)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            transition: "all 200ms ease",
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            Upload Photo from Gallery
          </button>
        </div>
      </div>
    );
  }

  /* ══════════════════════════════════════════
    MAIN LOBBY COMPONENT
  ══════════════════════════════════════════ */
  /* ─── Share QR Modal ─── */
  function ShareQRModal({ code, onClose }) {
    const joinUrl = `${window.location.origin}/join/details?code=${code}`;
    const whatsappText = `Join my quiz! Use code *${code}* or tap the link: ${joinUrl}`;
    const whatsappUrl  = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
      navigator.clipboard.writeText(joinUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        const ta = document.createElement("textarea");
        ta.value = joinUrl;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    };

    return (
      <div style={{ position:"fixed", inset:0, zIndex:400, background:"rgba(15,23,42,0.6)", backdropFilter:"blur(14px)", display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}
        onClick={onClose}>
        <div style={{ background:"#ffffff", border:"1px solid rgba(15,23,42,0.1)", borderRadius:28, padding:"36px 28px", maxWidth:360, width:"100%", boxShadow:"0 25px 60px rgba(15,23,42,0.18)", position:"relative", textAlign:"center" }}
          onClick={(e) => e.stopPropagation()}>
          <button onClick={onClose} style={{ position:"absolute", top:16, right:16, background:"rgba(15,23,42,0.06)", border:"1px solid rgba(15,23,42,0.1)", color:"#172B3A", borderRadius:"50%", width:36, height:36, fontSize:18, cursor:"pointer", lineHeight:"34px", textAlign:"center", fontFamily:"'Segoe UI',sans-serif", fontWeight:700 }}>×</button>

          <h2 style={{ color:"#172B3A", fontFamily:"'DM Sans',sans-serif", fontSize:22, fontWeight:800, marginBottom:4 }}>Share &amp; Invite</h2>
          <p style={{ color:"#64748b", fontSize:13, marginBottom:22 }}>Scan the QR or share the link with friends</p>

          {/* QR Code */}
          <div style={{ display:"inline-flex", padding:14, background:"#ffffff", border:"1px solid rgba(15,23,42,0.1)", borderRadius:16, marginBottom:22, boxShadow:"0 4px 16px rgba(15,23,42,0.06)" }}>
            <QRCodeSVG value={joinUrl} size={160} fgColor="#172B3A" />
          </div>

          {/* Session code pill - Crystal Clear High Contrast */}
          <div style={{ background: "#172B3A", border: "2px solid #0194B4", borderRadius: 16, padding: "12px 0", marginBottom: 20, boxShadow: "0 4px 18px rgba(1, 148, 180, 0.15)" }}>
            <span style={{ color: "#0194B4", fontSize: 10.5, letterSpacing: 2.5, display: "block", marginBottom: 4, fontFamily: "'DM Mono',monospace", fontWeight: 800 }}>SESSION CODE</span>
            <span style={{ color: "#ffffff", fontSize: 32, fontWeight: 800, letterSpacing: 6, fontFamily: "'DM Mono',monospace", textShadow: "0 2px 10px rgba(0,0,0,0.5)" }}>{code}</span>
          </div>

          {/* WhatsApp button */}
          <a href={whatsappUrl} target="_blank" rel="noreferrer"
            style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, width:"100%", background:"linear-gradient(135deg,#25d366,#128c7e)", border:"none", color:"#fff", fontFamily:"'Segoe UI',sans-serif", fontWeight:700, fontSize:14, borderRadius:14, padding:"13px 0", cursor:"pointer", boxShadow:"0 6px 20px rgba(37,211,102,0.35)", textDecoration:"none", marginBottom:10, boxSizing:"border-box" }}>
            {/* WhatsApp icon */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            Share on WhatsApp
          </a>

          {/* Copy link button */}
          <button onClick={handleCopy}
            style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, width:"100%", background: copied ? "#ecfdf5" : "#E6F7FA", border: copied ? "1.5px solid #a7f3d0" : "1.5px solid #E2E8F0", color: copied ? "#059669" : "#0194B4", fontFamily:"'Segoe UI',sans-serif", fontWeight:700, fontSize:14, borderRadius:14, padding:"13px 0", cursor:"pointer", transition:"all 0.2s", boxSizing:"border-box" }}>
            {copied ? (
              <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Link Copied!</>
            ) : (
              <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0194B4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>Copy Link</>
            )}
          </button>
        </div>
      </div>
    );
  }

  export default function Lobby() {
    const { sessionCode } = useParams();
    const normalizedSessionCode = String(sessionCode || "").trim().toUpperCase();
    const navigate = useNavigate();
    const profile  = useProfile();

    const [participants,     setParticipants]     = useState([]);
    const [loading,          setLoading]          = useState(true);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
    const [showAvatarPicker, setShowAvatarPicker] = useState(false);
    const [showShareQR,      setShowShareQR]      = useState(false);
    const [showBackgroundPicker, setShowBackgroundPicker] = useState(false);
    const { theme: playerBgTheme } = usePlayerBackgroundTheme(null, normalizedSessionCode);
    const { mood: playerAvatarMood, updateMood: updatePlayerAvatarMood } = usePlayerAvatarMood();
    const [selectedAvatar,   setSelectedAvatar]   = useState(profile?.selectedAvatar ?? 0);
    const [customAvatarUrl,  setCustomAvatarUrl]  = useState(null);
    const [galleryAvatars,   setGalleryAvatars]   = useState([]);  // uploaded URLs stored as extra avatar slots
    const [pageIndex,        setPageIndex]        = useState(0);
    const [gameStartPayload, setGameStartPayload] = useState(null);
    const [sessionEnded,     setSessionEnded]     = useState(
      () => !!sessionStorage.getItem(`session_ended_${String(sessionCode || "").trim().toUpperCase()}`)
    );

    const wsRef        = useRef(null);
    const reconnectRef = useRef(null);
    const pageTimerRef = useRef(null);
    const emojiInputRef = useRef(null);
    const countdownRetryRef = useRef(null);

    // ── CRITICAL: refs so WebSocket callbacks always read the LATEST value ──
    // React closures inside useEffect capture values at the time they are created.
    // Without refs, ws.onopen always sends avatar_id=0 (the initial value),
    // and ws.onmessage can't update state correctly after reconnects.
    const selectedAvatarRef = useRef(selectedAvatar);
    useEffect(() => { selectedAvatarRef.current = selectedAvatar; }, [selectedAvatar]);

    const customAvatarUrlRef = useRef(null);
    useEffect(() => { customAvatarUrlRef.current = customAvatarUrl; }, [customAvatarUrl]);

    // Merged avatar list: built-in + any gallery-uploaded URLs
    const allAvatars = [...AVATARS, ...galleryAvatars];

    // Resolve avatar src by index — works for both built-in and gallery slots
    const getAvatarSrc = (index) => {
      const idx = index ?? 0;
      if (idx < AVATARS.length) return `${process.env.PUBLIC_URL}${AVATARS[idx]}`;
      const galleryUrl = galleryAvatars[idx - AVATARS.length];
      return galleryUrl || `${process.env.PUBLIC_URL}${AVATARS[0]}`;
    };

    const playerName =
      sessionStorage.getItem(`playerName_${normalizedSessionCode}`) ||
      sessionStorage.getItem("playerName");

    /* responsive arena */
    const arenaSize = Math.min(
      typeof window !== "undefined" ? window.innerWidth * 0.92 : 380,
      420
    );

    /* ── Paged players ── */
    const others = participants.filter((p) => p.username !== playerName);

    useEffect(() => {
      const totalPages = Math.ceil(others.length / PAGE_SIZE);
      if (pageTimerRef.current) clearInterval(pageTimerRef.current);
      setPageIndex(0);
      if (totalPages > 1) {
        pageTimerRef.current = setInterval(() => {
          setPageIndex((prev) => (prev + 1) % Math.ceil(others.length / PAGE_SIZE));
        }, PAGE_MS);
      }
      return () => clearInterval(pageTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [others.length]);

    const totalPages = Math.ceil(others.length / PAGE_SIZE);
    const sliceStart = pageIndex * PAGE_SIZE;
    const pageSlice  = others.slice(sliceStart, sliceStart + PAGE_SIZE);
    const positions  = getPositions(pageSlice.length, arenaSize);

    /* ── WebSocket + polling ── */
    useEffect(() => {
      if (!playerName || !localStorage.getItem(`joined_token_${normalizedSessionCode}`)) {
        navigate(`/join/details?code=${encodeURIComponent(normalizedSessionCode)}`);
        return;
      }
      let isMounted = true;
      let socketClosedByCleanup = false;
      const applyGameStart = (payload) => {
        if (!isMounted || !payload) return;
        setGameStartPayload((prev) => {
          if (
            prev?.started_at_ms &&
            payload.started_at_ms &&
            prev.started_at_ms === payload.started_at_ms
          ) {
            return prev;
          }
          return payload;
        });
        setLoading(false);
      };

      const connectWebSocket = () => {
        const ws = new WebSocket(wsUrl(`ws/quiz/${normalizedSessionCode}/`));
        wsRef.current = ws;

        ws.onopen = () => {
          if (socketClosedByCleanup) {
            ws.close(1000, "Leaving page");
            return;
          }

          // ── CRITICAL FIX: use ref so reconnects always send the CURRENT avatar_id ──
          // Without selectedAvatarRef, this always sends the initial value (0) on reconnect
          ws.send(JSON.stringify({
            action: "join",
            username: playerName,
            avatar_id: selectedAvatarRef.current,
          }));
          // Re-announce gallery image on reconnect so other players see it
          if (customAvatarUrlRef.current) {
            ws.send(JSON.stringify({
              action: "avatar_image_url",
              username: playerName,
              image_url: customAvatarUrlRef.current,
            }));
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (!data?.type) return;

            if (data.type === "lobby_update") {
              if (isMounted) {
                setParticipants((prev) => mergeParticipants(prev, data.participants || []));
              }
            }

            if (data.type === "participant_join") {
              if (isMounted && data.participant) {
                setParticipants((prev) => upsertParticipant(prev, data.participant));
              }
            }

            if (data.type === "participant_leave") {
              if (isMounted) {
                setParticipants((prev) => removeParticipant(prev, data.username));
              }
            }

            if (data.type === "avatar_update") {
              if (isMounted) {
                // ── CRITICAL FIX: update avatar for ANY user including yourself ──
                // The server broadcasts avatar_update back to ALL clients including sender.
                // This ensures all players (including the one who changed) see the update.
                setParticipants((prev) => updateParticipantAvatar(prev, data.username, data.avatar_id));
              }
            }

            if (data.type === "avatar_image_url") {
              if (isMounted) {
                if (data.username === playerName) {
                  setCustomAvatarUrl(data.image_url);
                }
                setParticipants((prev) => updateParticipantAvatarUrl(prev, data.username, data.image_url));
              }
            }

            if (
              data.type === "game_start" ||
              ((data.type === "current_state" || data.type === "sync_state") &&
                (data.status === "starting" || data.state === "starting"))
            ) {
              applyGameStart(data);
              return;
            }

            if (
              data.type === "question" ||
              data.type === "broadcast_question" ||
              ((data.type === "current_state" || data.type === "sync_state") &&
                (data.status === "question" || data.state === "question") &&
                data.question)
            ) {
              navigate(`/answer/${normalizedSessionCode}`, {
                state: data.question
                  ? { preloadedQuestion: data.question, preloadedExpiresIn: data.expires_in }
                  : undefined,
              });
              return;
            }

            if (
              data.type === "quiz_started" ||
              ((data.type === "current_state" || data.type === "sync_state") &&
                data.status !== "starting" &&
                data.state !== "starting" &&
                (data.status === "question" || data.state === "question" || data.session_active)) ||
              (data.type === "host_update" && data.status === "question")
            ) {
              navigate(`/answer/${normalizedSessionCode}`);
              return;
            }

            if (
              data.type === "session_ended" ||
              data.type === "session_finished" ||
              data.type === "quiz_ended" ||
              data.action === "end_session" ||
              data.action === "end_quiz" ||
              (data.type === "host_update" && (data.status === "session_ended" || data.status === "quiz_ended" || data.status === "ended"))
            ) {
              sessionStorage.setItem(`session_ended_${normalizedSessionCode}`, "true");
              navigate(`/result/${normalizedSessionCode}`);
              return;
            }
          } catch {}
        };

        ws.onerror = () => {};
        ws.onclose = () => {
          if (isMounted && !socketClosedByCleanup) {
            reconnectRef.current = setTimeout(connectWebSocket, 2000);
          }
        };
      };

      connectWebSocket();

      axios.get(apiUrl(`api/session/${normalizedSessionCode}/`))
        .then((r) => {
          if (r.data?.state === "starting" && r.data?.game_start) {
            applyGameStart(r.data.game_start);
            return;
          }
          if (r.data?.started) {
            navigate(`/answer/${normalizedSessionCode}`);
            return;
          }
          if (r.data?.ended || r.data?.status === "ended") {
            setSessionEnded(true);
          }
          setLoading(false);
        })
        .catch(() => navigate("/"));

      // ── Polling: fallback sync when websocket is reconnecting ──
      const interval = setInterval(() => {
        if (!isMounted) return;
        axios.get(apiUrl(`api/session/${normalizedSessionCode}/`))
          .then((r) => {
            if (!isMounted) return;
            if (r.data?.state === "starting" && r.data?.game_start) {
              applyGameStart(r.data.game_start);
              return;
            }
            if (r.data?.started || r.data?.session_active || r.data?.state === "question" || r.data?.state === "leaderboard") {
              navigate(`/answer/${normalizedSessionCode}`);
              return;
            }
            if (r.data?.finished || r.data?.ended || r.data?.state === "ended" || r.data?.status === "ended") {
              sessionStorage.setItem(`session_ended_${normalizedSessionCode}`, "true");
              navigate(`/result/${normalizedSessionCode}`);
              return;
            }
          })
          .catch(() => {});
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          return; // WebSocket actively receives real-time participant events
        }
        axios.get(apiUrl(`api/session/${normalizedSessionCode}/participants/`))
          .then((r) => {
            if (!isMounted) return;
            setParticipants((prev) => mergeParticipants(prev, r.data || []));
          })
          .catch(() => {});
      }, 3000);

      let bc = null;
      try {
        bc = new BroadcastChannel(`quiz_chat_${normalizedSessionCode}`);
        bc.onmessage = (ev) => {
          try {
            const data = ev?.data;
            if (!data) return;
            if (data.type === "game_start") {
              applyGameStart(data);
              return;
            }
            if (
              data.type === "question" ||
              data.action === "broadcast_question" ||
              data.action === "question"
            ) {
              navigate(`/answer/${normalizedSessionCode}`, {
                state: data.question
                  ? { preloadedQuestion: data.question, preloadedExpiresIn: data.expires_in }
                  : undefined,
              });
              return;
            }
            if (
              data.type === "quiz_started" ||
              data.action === "start_quiz"
            ) {
              navigate(`/answer/${normalizedSessionCode}`);
              return;
            }
            if (
              data.type === "session_ended" ||
              data.type === "quiz_ended" ||
              data.action === "end_session" ||
              data.action === "end_quiz" ||
              data.status === "ended"
            ) {
              sessionStorage.setItem(`session_ended_${normalizedSessionCode}`, "true");
              navigate(`/result/${normalizedSessionCode}`);
              return;
            }
          } catch {}
        };
      } catch {}

      const onStorage = (e) => {
        try {
          if (
            (e.key === "session_ended_code" && String(e.newValue || "").trim().toUpperCase() === normalizedSessionCode) ||
            (e.key === `session_ended_${normalizedSessionCode}` && e.newValue === "true")
          ) {
            sessionStorage.setItem(`session_ended_${normalizedSessionCode}`, "true");
            navigate(`/result/${normalizedSessionCode}`);
          }
        } catch {}
      };
      window.addEventListener("storage", onStorage);

      return () => {
        isMounted = false;
        socketClosedByCleanup = true;
        if (bc) try { bc.close(); } catch {}
        window.removeEventListener("storage", onStorage);
        const ws = wsRef.current;
        if (ws?.readyState === WebSocket.OPEN) {
          ws.close(1000, "Leaving page");
        } else if (ws?.readyState === WebSocket.CONNECTING) {
          ws.onopen = () => ws.close(1000, "Leaving page");
          ws.onclose = null;
        }
        wsRef.current = null;
        if (reconnectRef.current) clearTimeout(reconnectRef.current);
        if (countdownRetryRef.current) clearTimeout(countdownRetryRef.current);
        clearInterval(interval);
      };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [normalizedSessionCode, playerName]);

    const handleLeaveSession = async () => {
      try {
        wsRef.current?.send(JSON.stringify({ action: "leave", username: playerName }));
        await axios.post(apiUrl(`api/leave/${normalizedSessionCode}/`), { username: playerName });
      } catch {}
      navigate("/");
    };

    const handleAvatarSelect = (index) => {
      // ── CRITICAL FIX: update the ref IMMEDIATELY so any in-flight WS send uses new value ──
      selectedAvatarRef.current = index;
      setSelectedAvatar(index);
      setCustomAvatarUrl(null);
      if (profile?.setSelectedAvatar) profile.setSelectedAvatar(index);
      setShowAvatarPicker(false);

      // Persist to sessionStorage so AnswerPage rejoins with the correct avatar_id
      sessionStorage.setItem("selectedAvatar", String(index));
      sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, String(index));

      // ── CRITICAL FIX: optimistically update OUR OWN entry in participants immediately ──
      // Don't wait for server echo — show the change to yourself instantly
      setParticipants((prev) =>
        updateParticipantAvatar(prev, playerName, index)
      );

      // Send to backend — it will broadcast avatar_update to ALL other clients
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          action: "avatar_update",
          avatar_id: index,
          username: playerName,
        }));
      }
    };

const handleGalleryPick = async (file) => {
  setShowAvatarPicker(false);

  const formData = new FormData();
  formData.append('image', file);

  try {
    const res = await fetch(apiUrl('api/upload-avatar/'), {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error('Upload failed:', res.status, errorText);
      return;
    }

    const json = await res.json();
    const url = json.url;
    if (!url) {
      console.error('No URL in response:', json);
      return;
    }

    // Compute new index before touching state
    const newGallery = [...galleryAvatars, url];
    const newIndex = AVATARS.length + newGallery.length - 1;

    // Update all state at the top level, not nested inside setters
    setGalleryAvatars(newGallery);
    setSelectedAvatar(newIndex);
    setCustomAvatarUrl(url);

    // Sync refs immediately
    selectedAvatarRef.current = newIndex;
    customAvatarUrlRef.current = url;

    // Persist
    if (profile?.setSelectedAvatar) profile.setSelectedAvatar(newIndex);
    sessionStorage.setItem('selectedAvatar', String(newIndex));
    sessionStorage.setItem(`selectedAvatar_${normalizedSessionCode}`, String(newIndex));

    // Optimistic UI update for your own bubble
    setParticipants((prev) => updateParticipantAvatar(prev, playerName, newIndex));

    // Broadcast — safe here since wsRef is read outside any setter
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'avatar_image_url',
        username: playerName,
        image_url: url, 
      }));
    }

  } catch (err) {
    console.error('Gallery pick failed:', err);
  }
};

    const handleEmojiSelect = (emojiValue) => {
  if (wsRef.current?.readyState === WebSocket.OPEN) {
    wsRef.current.send(JSON.stringify({
      action: "emoji_reaction",
      emoji: emojiValue,
      username: playerName,
    }));
  }
};


    /* ── Session Ended screen ── */
    if (sessionEnded) {
      return (
        <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"linear-gradient(160deg,#0a0a1a 0%,#0d1b3e 45%,#0a0a1a 100%)", fontFamily:"'Segoe UI',sans-serif" }}>
          <div style={{ textAlign:"center", padding:32 }}>
<div style={{ width: 64, height: 64, borderRadius: "50%", background: "#F4BE38", border: "2px solid #0194B4", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#172B3A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
</div>
            <h2 style={{ color:"#fff", fontSize:22, fontWeight:800, marginBottom:8 }}>Session Ended</h2>
            <p style={{ color:"rgba(255,255,255,0.45)", fontSize:14, marginBottom:28 }}>This quiz session has already ended.</p>
            <button onClick={() => navigate("/")} className="qm-btn-teal" style={{ padding:"12px 32px", fontSize:15, fontWeight:700 }}>Back to Home</button>
          </div>
        </div>
      );
    }

    /* ── Loading screen ── */
    if (loading) {
      return <VideoLoader title="Loading lobby..." subtitle="Syncing live participants" />;
    }

    if (gameStartPayload) {
      const checkAndAdvanceFromCountdown = (attempt = 0) => {
        if (countdownRetryRef.current) {
          clearTimeout(countdownRetryRef.current);
          countdownRetryRef.current = null;
        }
        axios
          .get(apiUrl(`api/session/${normalizedSessionCode}/`))
          .then((r) => {
            if (r.data?.finished || r.data?.ended || r.data?.state === "ended" || r.data?.status === "ended") {
              sessionStorage.setItem(`session_ended_${normalizedSessionCode}`, "true");
              navigate(`/result/${normalizedSessionCode}`);
              return;
            }
            if (r.data?.started && r.data?.state !== "starting") {
              navigate(`/answer/${normalizedSessionCode}`);
              return;
            }
            if (r.data?.state === "starting" && attempt < 12) {
              countdownRetryRef.current = setTimeout(() => {
                checkAndAdvanceFromCountdown(attempt + 1);
              }, 250);
            }
          })
          .catch(() => {});
      };

      return (
        <GameStartCountdown
          gameStart={gameStartPayload}
          playerName={playerName}
          playerAvatarSrc={customAvatarUrl || getAvatarSrc(selectedAvatar)}
          theme={playerBgTheme}
          onComplete={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              try {
                wsRef.current.send(JSON.stringify({ action: "get_state", username: playerName }));
              } catch {}
            }
            checkAndAdvanceFromCountdown(0);
          }}
        />
      );
    }

    const ringStyle = (ringIdx) => ({
      border: `2px solid ${RINGS[ringIdx].borderColor}99`,
      background: `${RINGS[ringIdx].color}0.1)`,
      boxShadow: `0 0 12px ${RINGS[ringIdx].color}0.2)`,
    });

    return (
      <div
        data-testid="lobby-root"
        data-theme-id={playerBgTheme.id}
        style={{
          minHeight: "100vh",
          ...getThemeBackgroundStyle(playerBgTheme, "lobby"),
          fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, sans-serif",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingBottom: 36,
          color: playerBgTheme.headingColor,
        }}
      >
        {getThemeOverlayStyle(playerBgTheme) && (
          <div aria-hidden="true" style={getThemeOverlayStyle(playerBgTheme)} />
        )}
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Outfit:wght@400;500;600;700;800;900&family=Montserrat:wght@400;500;600;700;800;900&display=swap');
          
          @keyframes ping {
            75%, 100% {
              transform: scale(2);
              opacity: 0;
            }
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .animate-fade-in {
            animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
          }
        `}</style>

        {!playerBgTheme.isPureImage && (
          /* Ambient Warm Glow */
          <div
            style={{
              position: "absolute",
              top: "-15%",
              left: "50%",
              transform: "translateX(-50%)",
              width: "800px",
              height: "550px",
              background: `radial-gradient(ellipse at center, ${playerBgTheme.auroraSecondary} 0%, ${playerBgTheme.auroraPrimary} 50%, transparent 75%)`,
              filter: "blur(40px)",
              pointerEvents: "none",
              zIndex: 0,
            }}
          />
        )}

        {/* Header: PIN & Share QR */}
        <div style={{ textAlign: "center", paddingTop: 32, zIndex: 5, position: "relative" }}>
          {/* Share QR Pill Button */}
          <button
            onClick={() => setShowShareQR(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#F7FAFC",
              border: "1.5px solid #0194B4",
              borderRadius: 99,
              padding: "6px 20px",
              marginBottom: 12,
              cursor: "pointer",
              transition: "all 0.2s",
              boxShadow: "0 2px 8px rgba(253, 224, 71, 0.3)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#F4BE38";
              e.currentTarget.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#F7FAFC";
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#172B3A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="3" height="3" rx="0.5" />
              <rect x="18" y="14" width="3" height="3" rx="0.5" />
              <rect x="14" y="18" width="3" height="3" rx="0.5" />
              <rect x="18" y="18" width="3" height="3" rx="0.5" />
            </svg>
            <span style={{ color: "#172B3A", fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", fontWeight: 800 }}>
              Share QR
            </span>
          </button>

          {/* Session Code Display */}
          <div
            style={{
              color: playerBgTheme.headingColor,
              fontSize: 54,
              fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "0.18em",
              textShadow: playerBgTheme.isDark
                ? "0 2px 14px rgba(0, 0, 0, 0.35)"
                : "0 2px 10px rgba(15, 23, 42, 0.05)",
            }}
          >
            {normalizedSessionCode}
          </div>
          <p style={{ color: playerBgTheme.subtextColor, fontSize: 13, marginTop: 4, letterSpacing: "0.02em", fontWeight: 800 }}>
            Share this code with friends!
          </p>
        </div>

        {/* ─── Concentric Live Radar Arena (Ocean Teal × Gold) ─── */}
        <div
          className="animate-fade-in"
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18,
            zIndex: 5,
            position: "relative",
            marginTop: 8,
          }}
        >
          {/* Radar Arena Container */}
          <div
            style={{
              position: "relative",
              width: arenaSize,
              height: arenaSize,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {/* Rotating Dashed Rings Canvas */}
            <RingCanvas arenaSize={arenaSize} />

            {/* Static Concentric Radar Circles */}
            {RINGS.map((ring, idx) => {
              const d = ring.r * 2 * (arenaSize / 420);
              return (
                <div
                  key={idx}
                  style={{
                    position: "absolute",
                    width: d,
                    height: d,
                    borderRadius: "50%",
                    border: `1.5px solid ${ring.borderColor}`,
                    background: `radial-gradient(circle, ${ring.glowColor} 0%, transparent 72%)`,
                    pointerEvents: "none",
                  }}
                />
              );
            })}

            {/* Radar Sweep Beam */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                background:
                  "conic-gradient(from 0deg, rgba(1, 148, 180, 0.16) 0deg, rgba(244, 190, 56, 0.08) 28deg, transparent 62deg)",
                animation: "spin 5s linear infinite",
                pointerEvents: "none",
              }}
            />

            {/* Orbiting Participants on Radar Rings */}
            {pageSlice.map((p, idx) => {
              const pos = positions[idx];
              if (!pos) return null;
              const avatarId = p?.avatar_id ?? 0;
              const avatarSrc = p?.avatar_url || getAvatarSrc(avatarId % allAvatars.length || 0);
              return (
                <div
                  key={p.username || idx}
                  style={{
                    position: "absolute",
                    left: pos.x,
                    top: pos.y,
                    transform: "translate(-50%, -50%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 4,
                    zIndex: 4,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      border: "2.5px solid #0194B4",
                      background: "#FFFFFF",
                      boxShadow: "0 4px 12px rgba(1, 148, 180, 0.22)",
                    }}
                  >
                    <LiveAvatar
                      src={avatarSrc}
                      alt={p.username || "Player"}
                      size={44}
                      mood="auto"
                      seed={p.username || idx}
                      interactive={false}
                    />
                  </div>
                  <span
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #E2E8F0",
                      color: "#172B3A",
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: "1px 8px",
                      borderRadius: 99,
                      maxWidth: 88,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      boxShadow: "0 2px 6px rgba(15, 23, 42, 0.08)",
                    }}
                  >
                    {p.username}
                  </span>
                </div>
              );
            })}

            {/* Center Player (You) with Avatar Edit */}
            <div
              onClick={() => setShowAvatarPicker(true)}
              style={{
                position: "relative",
                zIndex: 6,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: 82,
                  height: 82,
                  borderRadius: "50%",
                  border: "3px solid #0194B4",
                  padding: 3,
                  background: "#FFFFFF",
                  boxShadow: "0 0 0 6px rgba(1, 148, 180, 0.12), 0 8px 22px rgba(1, 148, 180, 0.25)",
                  transition: "transform 0.2s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
              >
                <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#F7FAFC" }}>
                  <LiveAvatar
                    src={getAvatarSrc(selectedAvatar)}
                    alt="You"
                    size={82}
                    mood={playerAvatarMood}
                    seed={playerName || "you"}
                    interactive={false}
                  />
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: -6,
                    left: "50%",
                    transform: "translateX(-50%)",
                    background: "#F4BE38",
                    border: "1.5px solid #0194B4",
                    color: "#172B3A",
                    fontSize: 9.5,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "1.5px 8px",
                    borderRadius: 99,
                    whiteSpace: "nowrap",
                    boxShadow: "0 2px 6px rgba(15, 23, 42, 0.14)",
                  }}
                >
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#172B3A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                  </svg>
                  <span>EDIT</span>
                </div>
              </div>
              <span
                style={{
                  marginTop: 10,
                  background: "#0194B4",
                  color: "#FFFFFF",
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: "2px 10px",
                  borderRadius: 99,
                  boxShadow: "0 3px 10px rgba(1, 148, 180, 0.25)",
                  whiteSpace: "nowrap",
                }}
              >
                {playerName || "You"} (You)
              </span>
            </div>
          </div>

          {/* Compact Status + Actions Card */}
          <div
            style={{
              width: "100%",
              maxWidth: 440,
              background: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: 14,
              padding: "14px 16px",
              boxShadow: "0 8px 24px rgba(1, 148, 180, 0.10)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ position: "relative", display: "flex", width: 9, height: 9 }}>
                  <span
                    style={{
                      position: "absolute",
                      width: "100%",
                      height: "100%",
                      borderRadius: "50%",
                      background: "#16A34A",
                      opacity: 0.6,
                      animation: "ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite",
                    }}
                  />
                  <span style={{ position: "relative", width: 9, height: 9, borderRadius: "50%", background: "#16A34A" }} />
                </span>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#172B3A" }}>
                  Waiting for presenter to start…
                </span>
              </div>
              <span
                style={{
                  background: "#FFF6D9",
                  border: "1px solid #F4BE38",
                  color: "#172B3A",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 9px",
                  borderRadius: 99,
                  whiteSpace: "nowrap",
                }}
              >
                {participants.length} in lobby
              </span>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => setShowShareQR(true)}
                className="qm-btn-teal"
                style={{
                  flex: 1,
                  minHeight: 42,
                  padding: "0 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
                <span>Share QR</span>
              </button>

              <button
                onClick={() => setShowLeaveConfirm(true)}
                style={{
                  flex: 1,
                  minHeight: 42,
                  padding: "0 16px",
                  background: "#DC2626",
                  border: "1px solid #DC2626",
                  borderRadius: 9,
                  color: "#FFFFFF",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  transition: "all 200ms ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#B91C1C")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "#DC2626")}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Leave</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowBackgroundPicker(true)}
              data-testid="player-background-design-btn"
              style={{
                width: "100%",
                minHeight: 40,
                padding: "0 14px",
                background: "#E6F7FA",
                border: "1.5px solid #0194B4",
                borderRadius: 9,
                color: "#01738D",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                transition: "all 200ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#F4BE38";
                e.currentTarget.style.borderColor = "#F4BE38";
                e.currentTarget.style.color = "#172B3A";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#E6F7FA";
                e.currentTarget.style.borderColor = "#0194B4";
                e.currentTarget.style.color = "#01738D";
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                <Palette size={15} strokeWidth={2.2} />
                <span>Background Design</span>
              </span>
              <span
                style={{
                  background: "rgba(255, 255, 255, 0.94)",
                  border: "1px solid rgba(1, 148, 180, 0.28)",
                  color: "#172B3A",
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: 99,
                  maxWidth: 150,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {playerBgTheme.name}
              </span>
            </button>
          </div>
        </div>

        {/* Avatar Picker Modal */}
        {showAvatarPicker && (
          <AvatarPicker
            currentIndex={selectedAvatar}
            currentMood={playerAvatarMood}
            onMoodChange={updatePlayerAvatarMood}
            onSelect={handleAvatarSelect}
            onClose={() => setShowAvatarPicker(false)}
            onGalleryPick={handleGalleryPick}
          />
        )}

        {/* Share QR Modal */}
        {showShareQR && (
          <ShareQRModal
            code={normalizedSessionCode}
            onClose={() => setShowShareQR(false)}
          />
        )}

        {/* Player Background Design Modal */}
        {showBackgroundPicker && (
          <PlayerBackgroundModal
            sessionCode={normalizedSessionCode}
            onClose={() => setShowBackgroundPicker(false)}
          />
        )}

        {/* Leave Confirm Modal */}
        {showLeaveConfirm && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 300,
              background: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(6px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              className="animate-fade-in"
              style={{
                width: "100%",
                maxWidth: 360,
                background: "#ffffff",
                border: "2px solid #0194B4",
                borderRadius: 24,
                padding: "28px 22px",
                textAlign: "center",
                boxSizing: "border-box",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.15)",
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "#fff1f2",
                  border: "1.5px solid #fecdd3",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </div>

              <h2 style={{ color: "#172B3A", fontWeight: 900, fontSize: 20, marginBottom: 6, lineHeight: 1.3 }}>
                Leave the game?
              </h2>
              <p style={{ color: "#64748b", fontSize: 13, marginBottom: 22, lineHeight: 1.5, fontWeight: 500 }}>
                Your spot in the lobby will be removed. Are you sure?
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button
                  onClick={() => setShowLeaveConfirm(false)}
                  style={{
                    width: "100%",
                    background: "#F4BE38",
                    border: "1.5px solid #0194B4",
                    color: "#172B3A",
                    borderRadius: 14,
                    padding: "13px 0",
                    cursor: "pointer",
                    fontWeight: 800,
                    fontSize: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 2px 8px rgba(1, 148, 180, 0.20)",
                  }}
                >
                  Stay in Game
                </button>
                <button
                  onClick={handleLeaveSession}
                  style={{
                    width: "100%",
                    background: "#DC2626",
                    border: "1px solid #DC2626",
                    color: "#FFFFFF",
                    borderRadius: 9,
                    minHeight: 42,
                    padding: "0 16px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 200ms ease",
                    fontSize: 14,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#B91C1C")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#DC2626")}
                >
                  Leave Session
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  Users,
  Presentation,
  ArrowRight,
  Radio,
  ChevronRight,
  ArrowLeft,
} from "lucide-react";
import { apiUrl } from "../config";
import { MOTION_EASE } from "../components/PageTransition";
import logo from "../assets/VDlogo.png";
import vdartTeal4k from "../assets/vdart-teal-4k.png";

const FLOATING_NODES = [
  { top: "16%", left: "11%", size: 12, color: "#0194B4", duration: 6.5, delay: 0 },
  { top: "24%", left: "48%", size: 9, color: "#F4BE38", duration: 7.2, delay: 0.4 },
  { top: "68%", left: "6%", size: 14, color: "#98E8DE", duration: 8, delay: 0.2 },
  { top: "19%", right: "10%", size: 11, color: "#0194B4", duration: 6.8, delay: 0.6 },
  { top: "74%", right: "8%", size: 13, color: "#F4BE38", duration: 7.6, delay: 0.3 },
  { top: "52%", left: "52%", size: 8, color: "#0194B4", duration: 5.9, delay: 0.8 },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const pinInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("player"); // "player" | "host"
  const [pin, setPin] = useState("");
  const [isPinFocused, setIsPinFocused] = useState(false);
  const [pinError, setPinError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const token = localStorage.getItem("authToken");
    const user = localStorage.getItem("adminUsername");
    if (token) {
      setIsLoggedIn(true);
      setAdminUser(user || "Admin");
    }
  }, []);

  const handleMouseMove = useCallback(
    (e) => {
      if (shouldReduceMotion) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      setParallax({ x: nx, y: ny });
    },
    [shouldReduceMotion]
  );

  // Check active session token for player
  const hasActiveSession = useCallback((sessionCode) => {
    const token = localStorage.getItem(`joined_token_${sessionCode}`);
    const name = sessionStorage.getItem(`playerName_${sessionCode}`);
    const ended = sessionStorage.getItem(`session_ended_${sessionCode}`);
    return Boolean(token && name && !ended);
  }, []);

  // Quick PIN submit
  const handlePinSubmit = async (e) => {
    if (e) e.preventDefault();
    const cleanPin = pin.trim().toUpperCase();

    if (!cleanPin) {
      setPinError("Please enter a 6-digit Game PIN");
      pinInputRef.current?.focus();
      return;
    }
    if (cleanPin.length < 4) {
      setPinError("PIN must be at least 4 digits");
      pinInputRef.current?.focus();
      return;
    }

    setIsValidating(true);
    setPinError("");

    try {
      if (hasActiveSession(cleanPin)) {
        navigate(`/already-joined?code=${cleanPin}`);
        return;
      }

      const { data: pinData } = await axios.get(apiUrl(`api/validate-pin/${cleanPin}/`));

      if (!pinData.valid) {
        setPinError(pinData.message || "Invalid or inactive Game PIN");
        return;
      }

      sessionStorage.setItem("lastSessionCode", cleanPin);
      navigate(`/join/details?code=${cleanPin}`);
    } catch (err) {
      if (err.response?.status === 404) {
        setPinError("Game PIN not found. Please check with your host.");
      } else {
        // Fallback: allow navigation to join details anyway so user can retry
        sessionStorage.setItem("lastSessionCode", cleanPin);
        navigate(`/join/details?code=${cleanPin}`);
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleClearPin = () => {
    setPin("");
    setPinError("");
    pinInputRef.current?.focus();
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="min-h-screen flex flex-col justify-between text-[#102A3A] relative overflow-hidden font-landing"
      style={{
        background:
          "linear-gradient(145deg, #F4FBFE 0%, #E3F4FA 48%, #D0ECF6 100%)",
        fontFamily:
          "'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* ─── RICH ARCHITECTURAL AMBIENT STAGE BACKDROP ─── */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Crisp dot coordinate matrix across full viewport */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "radial-gradient(rgba(1, 148, 180, 0.22) 1.25px, transparent 1.25px)",
            backgroundSize: "28px 28px",
            opacity: 0.55,
          }}
        />

        {/* Teal luminous gradient wash top-left */}
        <div
          style={{
            position: "absolute",
            top: "-14%",
            left: "-8%",
            width: 660,
            height: 540,
            background: "radial-gradient(circle, rgba(1, 148, 180, 0.22) 0%, transparent 70%)",
            filter: "blur(46px)",
            transform: `translate3d(${parallax.x * -14}px, ${parallax.y * -10}px, 0)`,
            transition: "transform 0.35s ease-out",
          }}
        />

        {/* Warm Gold bloom behind right card */}
        <div
          style={{
            position: "absolute",
            bottom: "-12%",
            right: "-4%",
            width: 620,
            height: 500,
            background: "radial-gradient(circle, rgba(244, 190, 56, 0.26) 0%, transparent 70%)",
            filter: "blur(46px)",
            transform: `translate3d(${parallax.x * 16}px, ${parallax.y * 12}px, 0)`,
            transition: "transform 0.35s ease-out",
          }}
        />

        {/* Soft Mint highlight behind center stage */}
        <div
          style={{
            position: "absolute",
            top: "26%",
            left: "36%",
            width: 480,
            height: 420,
            background: "radial-gradient(circle, rgba(152, 232, 222, 0.34) 0%, transparent 72%)",
            filter: "blur(48px)",
          }}
        />

        {/* Rotating Concentric Telemetry Rings framing Right Terminal Card */}
        <div
          style={{
            position: "absolute",
            top: "48%",
            right: "18%",
            width: 640,
            height: 640,
            opacity: 0.38,
            transform: "translate(50%, -50%)",
          }}
        >
          {[320, 460, 600].map((dim, idx) => (
            <div
              key={dim}
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                width: `${dim}px`,
                height: `${dim}px`,
                transform: "translate(-50%, -50%)",
                borderRadius: "50%",
                border:
                  idx === 1
                    ? "1.5px dashed rgba(244, 190, 56, 0.85)"
                    : "1.5px dashed rgba(1, 148, 180, 0.55)",
                animation: shouldReduceMotion
                  ? "none"
                  : `landingOrbit ${28 + idx * 10}s linear infinite ${idx === 1 ? "reverse" : ""}`,
              }}
            />
          ))}
        </div>

        {/* Faint Full-Bleed Architectural Watermark in Upper Background */}
        <img
          src={vdartTeal4k}
          alt=""
          className="select-none pointer-events-none hidden lg:block"
          style={{
            position: "absolute",
            top: "8%",
            right: "-4%",
            width: "520px",
            height: "auto",
            opacity: 0.055,
            transform: "rotate(-6deg)",
          }}
        />

        {/* Subtle Floating Geometric Arena Nodes */}
        {FLOATING_NODES.map((node, i) => (
          <motion.div
            key={i}
            animate={
              shouldReduceMotion
                ? undefined
                : { y: [0, -10, 0], opacity: [0.45, 0.85, 0.45] }
            }
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: node.duration,
                    delay: node.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
            style={{
              position: "absolute",
              top: node.top,
              left: node.left,
              right: node.right,
              width: node.size,
              height: node.size,
              borderRadius: i % 2 === 0 ? "50%" : "4px",
              transform: i % 2 === 0 ? undefined : "rotate(45deg)",
              border: `2px solid ${node.color}`,
              background: `${node.color}22`,
            }}
          />
        ))}

        {/* Layered Teal & Gold Architectural Wave Curves at Bottom */}
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            width: "100%",
            height: "240px",
          }}
        >
          <path
            d="M0,155 C280,78 580,210 920,126 C1160,68 1330,104 1440,140 L1440,260 L0,260 Z"
            fill="#98E8DE"
            fillOpacity="0.45"
          />
          <path
            d="M0,185 C390,122 760,230 1120,154 C1280,120 1375,142 1440,164 L1440,260 L0,260 Z"
            fill="#0194B4"
            fillOpacity="0.22"
          />
          <path
            d="M0,192 C350,136 740,224 1110,160 C1270,132 1370,148 1440,170"
            fill="none"
            stroke="#F4BE38"
            strokeWidth="3.5"
            strokeOpacity="0.65"
          />
        </svg>
      </div>

      {/* ─── TOP NAVIGATION BAR (CLEAN & FOCUSED) ─── */}
      <header
        className="relative z-10 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3 border-b border-[#CBE8F0]"
        style={{
          background: "rgba(255, 255, 255, 0.88)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { rotate: -4, scale: 1.05 }}
            className="w-10 h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0"
            style={{
              background: "linear-gradient(135deg, #F4BE38 0%, #FDE047 100%)",
              border: "1.5px solid #0194B4",
              boxShadow: "0 4px 12px rgba(244, 190, 56, 0.34)",
            }}
          >
            <img src={logo} alt="VDart Logo" className="h-6 w-auto object-contain" />
          </motion.div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-black text-sm sm:text-base tracking-tight text-[#102A3A] whitespace-nowrap">
                QUIZ <span className="text-[#0194B4]">MASTER</span>
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full"
                style={{
                  background: "#E6F7FA",
                  border: "1px solid #98E8DE",
                  color: "#01738D",
                  letterSpacing: "0.06em",
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0194B4]" />
                Live Arena
              </span>
            </div>
            <p className="text-[11px] font-semibold hidden sm:block truncate" style={{ color: "#475569" }}>
              VDart Live Interactive Polling Platform
            </p>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          {isLoggedIn ? (
            <motion.button
              whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={() => navigate("/admin")}
              className="px-3.5 sm:px-4 py-2 rounded-xl font-extrabold text-[11px] sm:text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                background: "#F4BE38",
                border: "1.5px solid #0194B4",
                color: "#102A3A",
                boxShadow: "0 4px 14px rgba(244, 190, 56, 0.32)",
              }}
            >
              <Presentation size={14} className="text-[#102A3A] shrink-0" />
              <span>
                Host Console<span className="hidden sm:inline"> ({adminUser})</span>
              </span>
              <ArrowRight size={13} className="shrink-0" />
            </motion.button>
          ) : (
            <motion.button
              whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={() => navigate("/admin-login")}
              className="px-3.5 sm:px-4 py-2 rounded-xl font-extrabold text-[11px] sm:text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap bg-[#102A3A] hover:bg-[#F4BE38] text-white hover:text-black transition-colors"
              style={{
                boxShadow: "0 4px 12px rgba(16, 42, 58, 0.22)",
              }}
            >
              <Presentation size={14} className="shrink-0" />
              <span>Host Sign In</span>
            </motion.button>
          )}
        </div>
      </header>

      {/* ─── MAIN STAGE: HERO + 4K TEAL EMBLEM FLIGHT SHOWCASE + PIN TERMINAL ─── */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-5 sm:py-8">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* LEFT STAGE (7 COLS): Hero Copy + 4K Teal Emblem Flight Composition */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.38, ease: MOTION_EASE }}
            className="lg:col-span-7 relative space-y-4 text-center lg:text-left"
          >
            {/* Status Eyebrow */}
            <div className="relative z-10 flex justify-center lg:justify-start">
              <div
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full"
                style={{
                  background: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid #98E8DE",
                  boxShadow: "0 6px 18px rgba(1, 148, 180, 0.14)",
                }}
              >
                <Radio size={14} className="text-[#0194B4] animate-pulse shrink-0" />
                <span
                  className="text-[10.5px] sm:text-[11px] font-extrabold uppercase text-[#102A3A]"
                  style={{ letterSpacing: "0.06em" }}
                >
                  Real-Time Interactive Quiz Platform
                </span>
              </div>
            </div>

            {/* Hero Headline + Lead */}
            <div className="relative z-10">
              <h1
                className="text-3xl sm:text-5xl lg:text-[3.25rem] font-black text-[#102A3A] tracking-tight leading-[1.07] mb-3"
                style={{ letterSpacing: "-0.03em" }}
              >
                Engage Every Player,{" "}
                <span className="relative inline-block">
                  <span
                    style={{
                      background: "linear-gradient(90deg, #0194B4 0%, #01738D 100%)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    Score in Real Time.
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:block absolute left-0 right-0 -bottom-1 h-1.5 rounded-full"
                    style={{
                      background: "linear-gradient(90deg, #F4BE38 0%, #98E8DE 100%)",
                      opacity: 0.78,
                    }}
                  />
                </span>
              </h1>
              <p
                className="text-sm sm:text-base font-semibold max-w-xl mx-auto lg:mx-0 leading-relaxed"
                style={{ color: "#334155" }}
              >
                Jump into any live quiz lobby in seconds with a 6-digit Game PIN—fast answers,
                live WebSocket sync, and instant podium standings.
              </p>
            </div>

            {/* Continuous 3D Kinetic 4K Teal Dart Loop Showcase (Behind hero headline on mobile, below text on desktop) */}
            <div
              className="pointer-events-none select-none flex items-center justify-center absolute inset-x-0 top-6 z-0 opacity-25 lg:static lg:z-auto lg:opacity-100 lg:justify-start lg:pt-3"
              aria-hidden="true"
            >
              <div
                className="relative flex items-center justify-center w-full max-w-[440px] h-44 sm:h-52 select-none pointer-events-none"
                style={{
                  perspective: 920,
                  transform: `translate3d(${parallax.x * 10}px, ${parallax.y * 8}px, 0)`,
                  transition: "transform 0.3s ease-out",
                }}
              >
                {/* Tilted 3D Orbital Halo Ellipse with Gold Satellite Spark */}
                <div
                  className="pointer-events-none absolute"
                  style={{
                    width: 310,
                    height: 112,
                    borderRadius: "50%",
                    border: "1.5px solid rgba(1, 148, 180, 0.24)",
                    transform: "rotate(-11deg)",
                    boxShadow: "inset 0 0 24px rgba(152, 232, 222, 0.22)",
                  }}
                >
                  {!shouldReduceMotion && (
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 5.5, repeat: Infinity, ease: "linear" }}
                      style={{
                        position: "absolute",
                        inset: -2,
                        borderRadius: "50%",
                        pointerEvents: "none",
                      }}
                    >
                      <span
                        style={{
                          position: "absolute",
                          top: -4,
                          left: "50%",
                          width: 9,
                          height: 9,
                          borderRadius: "50%",
                          background: "#F4BE38",
                          border: "1.5px solid #0194B4",
                          boxShadow: "0 0 12px rgba(244, 190, 56, 0.9)",
                        }}
                      />
                    </motion.span>
                  )}
                </div>

                {/* Live Broadcast Signal Pulse Rings Emanating Ahead of Nose */}
                {!shouldReduceMotion &&
                  [0, 1].map((waveIdx) => (
                    <motion.span
                      key={waveIdx}
                      initial={{ scale: 0.35, opacity: 0.6 }}
                      animate={{ scale: 2.1, opacity: 0 }}
                      transition={{
                        duration: 2.6,
                        delay: waveIdx * 1.25,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                      className="pointer-events-none absolute rounded-full"
                      style={{
                        right: "14%",
                        top: "44%",
                        width: 56,
                        height: 56,
                        border:
                          waveIdx === 0
                            ? "2px solid rgba(1, 148, 180, 0.55)"
                            : "2px solid rgba(244, 190, 56, 0.65)",
                      }}
                    />
                  ))}

                {/* Clean Trailing Wake Contrails Strictly Behind Tail Wing */}
                <svg
                  viewBox="0 0 440 200"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                  fill="none"
                >
                  <defs>
                    <linearGradient id="qm-wake-teal" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0194B4" stopOpacity="0" />
                      <stop offset="65%" stopColor="#0194B4" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#98E8DE" stopOpacity="0.85" />
                    </linearGradient>
                    <linearGradient id="qm-wake-gold" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#F4BE38" stopOpacity="0" />
                      <stop offset="70%" stopColor="#F4BE38" stopOpacity="0.6" />
                      <stop offset="100%" stopColor="#F4BE38" stopOpacity="0.95" />
                    </linearGradient>
                  </defs>
                  <motion.path
                    d="M16,136 Q68,128 112,114"
                    stroke="url(#qm-wake-teal)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="12 10"
                    animate={shouldReduceMotion ? undefined : { strokeDashoffset: [0, -44] }}
                    transition={
                      shouldReduceMotion
                        ? undefined
                        : { duration: 1.4, repeat: Infinity, ease: "linear" }
                    }
                  />
                  <motion.path
                    d="M32,158 Q82,150 132,138"
                    stroke="url(#qm-wake-gold)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeDasharray="9 11"
                    animate={shouldReduceMotion ? undefined : { strokeDashoffset: [0, -40] }}
                    transition={
                      shouldReduceMotion
                        ? undefined
                        : { duration: 1.7, repeat: Infinity, ease: "linear" }
                    }
                  />
                </svg>

                {/* Altitude-Synced Floor Shadow */}
                <motion.div
                  className="pointer-events-none absolute bottom-3 rounded-full"
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : {
                          scaleX: [1, 0.82, 0.94, 1.05, 1],
                          opacity: [0.24, 0.12, 0.2, 0.26, 0.24],
                        }
                  }
                  transition={
                    shouldReduceMotion
                      ? undefined
                      : { duration: 6.4, repeat: Infinity, ease: "easeInOut" }
                  }
                  style={{
                    width: 210,
                    height: 18,
                    background:
                      "radial-gradient(ellipse, rgba(1, 115, 141, 0.42) 0%, transparent 72%)",
                    filter: "blur(6px)",
                  }}
                />

                {/* Kinetic 3D Banking 4K Teal Emblem (Continuous Loop) */}
                <motion.div
                  initial={
                    shouldReduceMotion
                      ? false
                      : { opacity: 0, x: -24, scale: 0.92 }
                  }
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          x: [-8, 18, 6, -12, -8],
                          y: [4, -13, -3, 7, 4],
                          rotate: [-2.5, -6.5, 1.5, -1, -2.5],
                          rotateX: [0, 14, -7, 8, 0],
                          rotateY: [0, -10, 8, -4, 0],
                        }
                  }
                  transition={
                    shouldReduceMotion
                      ? { duration: 0.1 }
                      : {
                          opacity: { duration: 0.35 },
                          x: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                          y: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                          rotate: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                          rotateX: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                          rotateY: { duration: 6.4, repeat: Infinity, ease: "easeInOut" },
                        }
                  }
                  className="relative z-10 w-56 sm:w-72 lg:w-[310px]"
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <motion.img
                    src={vdartTeal4k}
                    alt=""
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : {
                            filter: [
                              "drop-shadow(0 16px 24px rgba(1, 148, 152, 0.24)) brightness(1)",
                              "drop-shadow(0 24px 36px rgba(1, 148, 152, 0.36)) brightness(1.08)",
                              "drop-shadow(0 16px 24px rgba(1, 148, 152, 0.24)) brightness(1)",
                            ],
                          }
                    }
                    transition={
                      shouldReduceMotion
                        ? undefined
                        : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
                    }
                    className="w-full h-auto object-contain"
                  />
                </motion.div>
              </div>
            </div>
          </motion.div>

          {/* RIGHT STAGE (5 COLS): Interactive 6-Digit PIN Terminal & Host Launchpad */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.4, delay: 0.06, ease: MOTION_EASE }}
            className="lg:col-span-5 w-full max-w-md mx-auto"
          >
            <div
              className="rounded-[28px] overflow-hidden relative"
              style={{
                background: "rgba(255, 255, 255, 0.98)",
                border: "1.5px solid #BFE5EE",
                boxShadow:
                  "0 28px 60px -16px rgba(1, 148, 180, 0.28), 0 12px 28px -12px rgba(16, 42, 58, 0.16)",
              }}
            >
              {/* Top Signature Gradient Accent Strip */}
              <div
                style={{
                  height: "5px",
                  width: "100%",
                  background: "linear-gradient(90deg, #0194B4 0%, #98E8DE 52%, #F4BE38 100%)",
                }}
              />

              <div className="p-5 sm:p-7">
                {/* Segmented Mode Selector with Animated Indicator */}
                <LayoutGroup id="landing-mode-tabs">
                  <div
                    className="p-1.5 rounded-2xl flex items-center gap-1.5 mb-6"
                    style={{
                      background: "#EFF8FB",
                      border: "1px solid #CBE8F0",
                    }}
                  >
                    {[
                      { key: "player", label: "Join Live Quiz", icon: Users },
                      { key: "host", label: "Host Console", icon: Presentation },
                    ].map((tab) => {
                      const active = activeTab === tab.key;
                      const TabIcon = tab.icon;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setActiveTab(tab.key)}
                          className="relative flex-1 min-w-0 px-2.5 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          style={{
                            color: active ? "#102A3A" : "#475569",
                            letterSpacing: "0.04em",
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="landing-mode-pill"
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0.05 }
                                  : { type: "spring", stiffness: 420, damping: 32 }
                              }
                              className="absolute inset-0 rounded-xl"
                              style={{
                                background: "#F4BE38",
                                border: "1.5px solid #0194B4",
                                boxShadow: "0 4px 12px rgba(244, 190, 56, 0.42)",
                              }}
                              aria-hidden="true"
                            />
                          )}
                          <TabIcon size={14} className="relative z-10 shrink-0" />
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </LayoutGroup>

                <AnimatePresence mode="wait" initial={false}>
                  {activeTab === "player" ? (
                    <motion.div
                      key="tab-player"
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                      transition={{ duration: shouldReduceMotion ? 0.06 : 0.2, ease: MOTION_EASE }}
                      className="space-y-4"
                    >
                      <p className="text-center text-xs font-semibold" style={{ color: "#475569" }}>
                        Type or paste the 6-digit code displayed on your host&apos;s screen
                      </p>

                      <form onSubmit={handlePinSubmit} className="space-y-3.5">
                        {/* 6-Tile Sculpted PIN Display Over Unified Accessible Input */}
                        <div
                          className="relative select-none"
                          onClick={() => pinInputRef.current?.focus()}
                        >
                          <input
                            ref={pinInputRef}
                            type="text"
                            value={pin}
                            onFocus={() => setIsPinFocused(true)}
                            onBlur={() => setIsPinFocused(false)}
                            onChange={(e) => {
                              setPin(
                                e.target.value
                                  .replace(/[^0-9a-zA-Z]/g, "")
                                  .toUpperCase()
                                  .slice(0, 6)
                              );
                              if (pinError) setPinError("");
                            }}
                            placeholder="ENTER PIN"
                            aria-label="Enter 6-digit Game PIN"
                            maxLength={6}
                            autoFocus
                            autoComplete="off"
                            className="absolute inset-0 w-full h-full z-10 opacity-0 cursor-text"
                            style={{ fontSize: "16px" }}
                          />

                          <div
                            className="grid grid-cols-6 gap-2 sm:gap-2.5 pointer-events-none"
                            aria-hidden="true"
                          >
                            {[0, 1, 2, 3, 4, 5].map((slot) => {
                              const char = pin[slot] || "";
                              const isCurrent =
                                isPinFocused && slot === Math.min(pin.length, 5) && !char;
                              const isFilled = Boolean(char);

                              let tileBorder = "#CBE8F0";
                              let tileBg = "#F6FBFC";
                              let tileShadow = "inset 0 2px 4px rgba(16, 42, 58, 0.04)";

                              if (pinError) {
                                tileBorder = "#EF4444";
                                tileBg = "#FEF2F2";
                              } else if (isFilled) {
                                tileBorder = "#0194B4";
                                tileBg = "#FFFFFF";
                                tileShadow = "0 6px 16px -6px rgba(1, 148, 180, 0.32)";
                              } else if (isCurrent) {
                                tileBorder = "#F4BE38";
                                tileBg = "#FFFDF5";
                                tileShadow = "0 0 0 3px rgba(244, 190, 56, 0.25)";
                              }

                              return (
                                <motion.div
                                  key={slot}
                                  animate={
                                    isFilled && !shouldReduceMotion
                                      ? { scale: [0.94, 1.03, 1] }
                                      : { scale: 1 }
                                  }
                                  transition={{ duration: 0.16 }}
                                  className="h-14 sm:h-16 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl"
                                  style={{
                                    fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
                                    background: tileBg,
                                    border: `2px solid ${tileBorder}`,
                                    color: "#102A3A",
                                    boxShadow: tileShadow,
                                  }}
                                >
                                  {char ? (
                                    <span>{char}</span>
                                  ) : isCurrent ? (
                                    <span className="w-0.5 h-6 rounded-full bg-[#0194B4] animate-pulse" />
                                  ) : (
                                    <span style={{ color: "#94A3B8" }}>•</span>
                                  )}
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>

                        {/* PIN Status & Quick Clear Row */}
                        <div className="flex items-center justify-between text-[11px] font-bold px-0.5 min-h-[24px]">
                          <span
                            style={{
                              color: pin.length >= 4 ? "#01738D" : "#64748B",
                            }}
                          >
                            {pin.length}/6 characters entered
                          </span>
                          {pin && (
                            <button
                              type="button"
                              onClick={handleClearPin}
                              className="bg-[#E6F7FA] hover:bg-[#F4BE38] text-[#102A3A] hover:text-black text-[10.5px] font-black px-2.5 py-0.5 rounded-lg cursor-pointer transition-colors"
                            >
                              CLEAR
                            </button>
                          )}
                        </div>

                        {pinError && (
                          <motion.div
                            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="py-2.5 px-3 rounded-xl text-xs font-black text-red-700 bg-red-50 border border-red-300 text-center"
                          >
                            {pinError}
                          </motion.div>
                        )}

                        {/* Primary Join Action Button */}
                        <motion.button
                          type="submit"
                          disabled={isValidating}
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                          className="qm-btn-teal w-full min-h-[48px] px-5 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isValidating ? (
                            <span className="flex items-center gap-2">
                              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              Connecting...
                            </span>
                          ) : (
                            <>
                              <span>Join Live Arena</span>
                              <ArrowRight size={17} strokeWidth={2.5} />
                            </>
                          )}
                        </motion.button>
                      </form>

                      {/* Clean Host Switch Link */}
                      <div className="pt-3 flex items-center justify-center border-t border-[#E2E8F0]">
                        <button
                          type="button"
                          onClick={() => setActiveTab("host")}
                          className="hover:text-[#0194B4] flex items-center gap-1 cursor-pointer text-xs text-[#102A3A] font-extrabold whitespace-nowrap"
                        >
                          <span>Running a quiz session? Switch to Host Console</span>
                          <ChevronRight size={14} strokeWidth={2.4} className="shrink-0" />
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="tab-host"
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                      transition={{ duration: shouldReduceMotion ? 0.06 : 0.2, ease: MOTION_EASE }}
                      className="space-y-4"
                    >
                      <div className="text-center space-y-2 py-2">
                        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[#E6F7FA] border border-[#98E8DE]">
                          <Presentation size={22} className="text-[#0194B4]" />
                        </div>
                        <span className="text-xs font-black text-[#01738D] uppercase tracking-wider block">
                          Presenter Console &amp; Controls
                        </span>
                        <p className="text-xs font-semibold leading-relaxed" style={{ color: "#475569" }}>
                          Manage quizzes, launch live arenas, and control your session directly
                          from the presenter workspace.
                        </p>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                        onClick={() => navigate(isLoggedIn ? "/admin" : "/admin-login")}
                        className="w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer bg-[#102A3A] hover:bg-[#F4BE38] text-white hover:text-black transition-colors whitespace-nowrap"
                        style={{
                          boxShadow: "0 10px 24px -4px rgba(16, 42, 58, 0.35)",
                          letterSpacing: "0.04em",
                        }}
                      >
                        <Presentation size={17} />
                        <span>Sign In to Admin</span>
                        <ArrowRight size={17} strokeWidth={2.5} />
                      </motion.button>

                      <div className="pt-2.5 flex items-center justify-center border-t border-[#E2E8F0]">
                        <button
                          type="button"
                          onClick={() => setActiveTab("player")}
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#01738D] hover:text-[#102A3A] cursor-pointer"
                        >
                          <ArrowLeft size={13} />
                          <span>Back to Participant PIN Entry</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* ─── FOOTER ─── */}
      <footer
        className="relative z-10 px-4 sm:px-8 py-3 border-t border-[#CBE8F0] flex flex-col sm:flex-row items-center justify-between gap-2 text-center text-[11px] sm:text-xs text-[#102A3A] font-bold"
        style={{
          background: "rgba(255, 255, 255, 0.9)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span className="font-black text-[#102A3A] tracking-wide">
            VDART ENTERPRISE LIVE SUITE
          </span>
          <span className="text-[#102A3A] font-black">•</span>
          <span className="font-bold" style={{ color: "#475569" }}>
            Version 2.0.4
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 font-extrabold text-[#102A3A]">
          <button
            type="button"
            onClick={() => navigate("/admin-login")}
            className="hover:text-[#0194B4] cursor-pointer font-extrabold text-[#102A3A]"
          >
            Host Portal
          </button>
          <span>•</span>
          <span style={{ color: "#01738D" }}>Secure WebSocket TLS</span>
        </div>
      </footer>

      {/* ─── FONT & KEYFRAME ANIMATIONS ─── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Outfit:wght@400;500;600;700;800;900&family=Montserrat:wght@400;500;600;700;800;900&display=swap');

        .font-landing {
          font-family: 'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }

        @keyframes landingOrbit {
          0% { transform: translate(-50%, -50%) rotate(0deg); }
          100% { transform: translate(-50%, -50%) rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

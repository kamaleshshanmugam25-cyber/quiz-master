import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Lock,
  User,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { apiUrl } from "../config";
import logo from "../assets/VDlogo.png";

export default function AdminLogin() {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem("rememberAdminUsername"));
    } catch {
      return false;
    }
  });
  const [form, setForm] = useState(() => {
    let savedUser = "";
    try {
      savedUser = localStorage.getItem("rememberAdminUsername") || "";
    } catch {}
    return {
      username: savedUser,
      password: "",
      email: "",
      confirmPassword: "",
    };
  });

  const navigate = useNavigate();

  useEffect(() => {
    if (!rememberMe) {
      try {
        localStorage.removeItem("rememberAdminUsername");
      } catch {}
    }
  }, [rememberMe]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (error) setError("");
  };

  // Login handler
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.username.trim() || !form.password) {
      return setError("Please enter your username and password.");
    }

    setLoading(true);

    try {
      const res = await axios.post(apiUrl("api/admin-login/"), {
        username: form.username.trim(),
        password: form.password,
      });

      if (res.data.token) {
        localStorage.setItem("authToken", res.data.token);
        localStorage.setItem("adminUsername", form.username.trim());
        if (rememberMe) {
          localStorage.setItem("rememberAdminUsername", form.username.trim());
        } else {
          localStorage.removeItem("rememberAdminUsername");
        }
        axios.defaults.headers.common["Authorization"] = `Token ${res.data.token}`;
        navigate("/admin");
      } else {
        setError("Sign-in failed. Please verify credentials.");
      }
    } catch (err) {
      if (err.response?.status === 400 || err.response?.status === 401) {
        setError("Invalid username or password.");
      } else if (err.response?.status === 404) {
        setError("Backend server endpoint not found (404). Server on port 8001.");
      } else if (!err.response) {
        setError("Unable to connect to backend server on port 8001.");
      } else {
        setError(err.response?.data?.error || err.message || "Sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Register handler
  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.username.trim() || !form.email.trim() || !form.password || !form.confirmPassword) {
      return setError("Please fill in all required fields.");
    }

    if (form.password !== form.confirmPassword) {
      return setError("Passwords do not match.");
    }

    setLoading(true);

    try {
      const res = await axios.post(apiUrl("api/admin-register/"), {
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      if (res.status === 200 || res.status === 201) {
        setSuccess("Account created successfully! You can now sign in.");
        setMode("login");
        setForm({
          username: form.username.trim(),
          password: "",
          email: "",
          confirmPassword: "",
        });
      } else {
        setError("Registration failed. Please try again.");
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.username?.[0] ||
          err.response?.data?.email?.[0] ||
          "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setError("");
    setSuccess("");
    setForm((prev) => ({
      username: m === "login" && rememberMe ? prev.username : "",
      password: "",
      email: "",
      confirmPassword: "",
    }));
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between text-[#102A3A] relative overflow-hidden"
      style={{
        background: "radial-gradient(ellipse at 50% 0%, #FFFFFF 0%, #EFF8FC 50%, #D9EFF7 100%)",
        fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Montserrat', -apple-system, sans-serif",
      }}
    >
      {/* Subtle Decorative Ocean Teal Wave Backdrop */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="pointer-events-none fixed bottom-0 left-0 w-full h-48 z-0"
      >
        <path
          d="M0,160 C320,270 640,120 980,210 C1220,270 1350,180 1440,140 L1440,320 L0,320 Z"
          fill="#0194B4"
          fillOpacity="0.14"
        />
        <path
          d="M0,220 C360,300 720,190 1100,265 C1280,300 1380,245 1440,220 L1440,320 L0,320 Z"
          fill="#01738D"
          fillOpacity="0.12"
        />
      </svg>

      {/* ─── TOP BAR ─── */}
      <header
        className="relative z-10 px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-2 border-b border-[#CFE6EE]"
        style={{
          background: "rgba(255, 255, 255, 0.90)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center p-1.5"
            style={{
              background: "#E6F7FA",
              border: "1.5px solid #0194B4",
              boxShadow: "0 2px 8px rgba(1, 148, 180, 0.16)",
            }}
          >
            <img src={logo} alt="VDart Logo" className="h-5 w-auto object-contain" />
          </div>
          <span className="font-extrabold text-sm tracking-tight text-[#102A3A] whitespace-nowrap">
            QUIZ <span className="text-[#0194B4]">MASTER</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="qm-btn-teal text-xs font-semibold flex items-center gap-1.5 px-3 sm:px-3.5 py-2 cursor-pointer whitespace-nowrap shrink-0"
          style={{ minHeight: 38 }}
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </button>
      </header>

      {/* ─── CENTERED SINGLE CARD ─── */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3.5 sm:px-4 py-6 sm:py-12">
        <div
          className="w-full max-w-[430px] bg-white rounded-3xl p-5 sm:p-8 transition-all"
          style={{
            border: "1.5px solid #CFE6EE",
            boxShadow:
              "0 24px 60px -12px rgba(1, 148, 180, 0.22), 0 8px 24px -6px rgba(16, 42, 58, 0.08)",
          }}
        >
          {/* Card Header */}
          <div className="text-center mb-6">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3.5"
              style={{
                background: "#E6F7FA",
                border: "1.5px solid #B8E6F2",
              }}
            >
              <Lock size={21} color="#0194B4" strokeWidth={2.2} />
            </div>
            <h1 className="text-xl font-black text-[#102A3A] tracking-tight">
              {mode === "login" ? "Admin Sign In" : "Create Account"}
            </h1>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              {mode === "login"
                ? "Access your presentation dashboard"
                : "Register a new presenter account"}
            </p>
          </div>

          {/* Feedback Alerts */}
          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-start gap-2 animate-fade-in">
              <AlertCircle size={15} className="text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-start gap-2 animate-fade-in">
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={mode === "login" ? handleLogin : handleRegister} className="space-y-5">
            <FormField
              label={mode === "login" ? "Username or Email" : "Username"}
              icon={<User size={16} color="#0194B4" />}
              type="text"
              placeholder={mode === "login" ? "Enter username or email" : "Choose a username"}
              value={form.username}
              onChange={set("username")}
              disabled={loading}
            />

            {mode === "register" && (
              <FormField
                label="Email Address"
                icon={<Mail size={16} color="#0194B4" />}
                type="email"
                placeholder="Enter email address"
                value={form.email}
                onChange={set("email")}
                disabled={loading}
              />
            )}

            <FormField
              label="Password"
              icon={<Lock size={16} color="#0194B4" />}
              type="password"
              placeholder="Enter password"
              value={form.password}
              onChange={set("password")}
              disabled={loading}
              isPassword
            />

            {mode === "register" && (
              <FormField
                label="Confirm Password"
                icon={<Lock size={16} color="#0194B4" />}
                type="password"
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={set("confirmPassword")}
                disabled={loading}
                isPassword
              />
            )}

            {mode === "login" && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#0194B4] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#102A3A]">Remember Me</span>
                </label>
                <span className="text-xs font-semibold text-slate-400">Admin Portal</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="qm-btn-teal w-full mt-2 min-h-[46px] px-5 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing...</span>
                </span>
              ) : (
                <>
                  <span>{mode === "login" ? "Sign In" : "Create Account"}</span>
                  <ArrowRight size={16} strokeWidth={2.4} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            {mode === "login" ? (
              <p className="text-xs text-slate-600 font-semibold">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="text-[#0194B4] font-bold hover:text-[#01738D] hover:underline cursor-pointer"
                >
                  Register Now
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-600 font-semibold">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-[#0194B4] font-bold hover:text-[#01738D] hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
            )}
          </div>
        </div>

        <p className="mt-5 text-xs text-slate-500 font-semibold tracking-wide text-center">
          Quiz Master · Admin Portal
        </p>
      </div>

      <style>{`
        .qm-login-input:-webkit-autofill,
        .qm-login-input:-webkit-autofill:hover,
        .qm-login-input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 100px #ffffff inset !important;
          -webkit-text-fill-color: #102A3A !important;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.25s ease both;
        }
      `}</style>
    </div>
  );
}

// Reusable Form Field Component
function FormField({ label, icon, type, placeholder, value, onChange, disabled, isPassword }) {
  const [showPassword, setShowPassword] = useState(false);
  const inputType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div>
      {label && (
        <label className="block text-xs font-bold text-[#102A3A] uppercase tracking-wider mb-2">
          {label}
        </label>
      )}
      <div
        className="relative flex items-center rounded-xl transition-all focus-within:ring-2 focus-within:ring-[#0194B4]/25 focus-within:border-[#0194B4]"
        style={{
          background: "#FFFFFF",
          border: "1.5px solid #CBD5E1",
        }}
      >
        <div className="pl-3.5 pr-3 flex items-center pointer-events-none">{icon}</div>

        <input
          type={inputType}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required
          className="qm-login-input w-full py-3 pr-11 text-sm font-medium text-[#102A3A] bg-transparent focus:outline-none placeholder:text-slate-400"
        />

        {isPassword && (
          <button
            type="button"
            className="absolute right-3 text-slate-500 hover:text-[#0194B4] transition-colors p-1.5 cursor-pointer"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
    </div>
  );
}

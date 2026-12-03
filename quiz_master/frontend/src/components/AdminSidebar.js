import { useLocation, useNavigate } from "react-router-dom";
import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { apiUrl } from "../config";
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  useAdminUI,
} from "../context/AdminUIContext";
import { MOTION_EASE, SIDEBAR_DURATION } from "./PageTransition";
import {
  LayoutDashboard,
  PlusCircle,
  Radio,
  Library as LibraryIcon,
  BarChart3,
  LogOut,
  Menu,
  X,
  Tv,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  MonitorPlay,
  Palette,
} from "lucide-react";

const MENU = [
  { name: "Dashboard", icon: LayoutDashboard, path: "/admin" },
  { name: "Create Quiz", icon: PlusCircle, path: "/admin/create-quiz" },
  { name: "Host Live", icon: Radio, path: "/admin/quiz-management" },
  { name: "Library", icon: LibraryIcon, path: "/admin/library" },
  { name: "Reports & Stats", icon: BarChart3, path: "/admin/reports" },
  { name: "Background Design", icon: Palette, path: "/admin/background-design" },
];

const AdminSidebar = React.memo(function AdminSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { isSidebarCollapsed, toggleSidebarCollapse } = useAdminUI();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tooltip, setTooltip] = useState(null);
  const sidebarRef = useRef(null);

  const [activeSessionCode, setActiveSessionCode] = useState(() => {
    try {
      const match = location.pathname.match(/\/admin\/active\/([A-Za-z0-9]+)/);
      if (match) return match[1];
      return localStorage.getItem("active_session_code") || null;
    } catch {
      return null;
    }
  });

  const username = (() => {
    try {
      const u = localStorage.getItem("adminUsername");
      return u?.trim() || "Admin";
    } catch {
      return "Admin";
    }
  })();

  const fetchActiveSession = useCallback(async () => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    const match = location.pathname.match(/\/admin\/active\/([A-Za-z0-9]+)/);
    if (match) {
      const code = match[1];
      setActiveSessionCode((prev) => (prev !== code ? code : prev));
      if (localStorage.getItem("active_session_code") !== code) {
        localStorage.setItem("active_session_code", code);
      }
      return;
    }

    try {
      const res = await axios.get(apiUrl("api/active_session/"), {
        headers: { Authorization: `Token ${token}` },
      });
      if (res.data?.code && !res.data?.finished) {
        const code = res.data.code;
        setActiveSessionCode((prev) => (prev !== code ? code : prev));
        if (localStorage.getItem("active_session_code") !== code) {
          localStorage.setItem("active_session_code", code);
        }
      } else {
        setActiveSessionCode((prev) => (prev !== null ? null : prev));
        localStorage.removeItem("active_session_code");
      }
    } catch {
      // Keep existing code if request fails temporarily
    }
  }, [location.pathname]);

  useEffect(() => {
    fetchActiveSession();
    const interval = setInterval(fetchActiveSession, 6000);

    const onSessionEnded = () => {
      setActiveSessionCode(null);
      localStorage.removeItem("active_session_code");
    };
    window.addEventListener("session:ended", onSessionEnded);

    return () => {
      clearInterval(interval);
      window.removeEventListener("session:ended", onSessionEnded);
    };
  }, [fetchActiveSession]);

  // Ensure mobile drawer closes on external navigation (e.g. browser back/forward) or desktop resize
  useEffect(() => {
    setMobileOpen(false);
    setTooltip(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    if (!isSidebarCollapsed) setTooltip(null);
  }, [isSidebarCollapsed]);

  const isActive = (p) =>
    p === "/admin" ? location.pathname === "/admin" : location.pathname.startsWith(p);

  const go = (path) => {
    navigate(path);
    setMobileOpen(false);
    setTooltip(null);
  };

  const copySessionLink = (e) => {
    e.stopPropagation();
    if (!activeSessionCode) return;
    const url = `${window.location.origin}/join/details?code=${activeSessionCode}`;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
  };

  const openProjectorScreen = (e) => {
    e.stopPropagation();
    if (activeSessionCode) {
      window.open(`/audience/${activeSessionCode}`, "_blank");
    }
  };

  const showFloatingTooltip = (e, label) => {
    if (!isSidebarCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const hideFloatingTooltip = () => setTooltip(null);

  const widthTransition = shouldReduceMotion
    ? { duration: 0.05 }
    : { duration: SIDEBAR_DURATION, ease: MOTION_EASE };

  const labelTransition = shouldReduceMotion
    ? { duration: 0.05 }
    : { duration: 0.2, ease: MOTION_EASE };

  const activeIndicatorTransition = shouldReduceMotion
    ? { duration: 0.05 }
    : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 };

  const buttonHover = shouldReduceMotion
    ? undefined
    : { scale: 1.035, transition: { duration: 0.16, ease: MOTION_EASE } };

  const buttonTap = shouldReduceMotion
    ? undefined
    : { scale: 0.975, transition: { duration: 0.1 } };

  const renderNavContent = ({ collapsed = false, isMobile = false, onClose } = {}) => {
    const layoutScopeId = isMobile ? "admin-sidebar-mobile" : "admin-sidebar-desktop";
    const activePillId = isMobile
      ? "admin-sidebar-active-pill-mobile"
      : "admin-sidebar-active-pill-desktop";

    return (
      <div className="h-full w-full flex flex-col bg-white text-[#102A3A] border-r border-[#E2E8F0] font-sans select-none overflow-hidden shadow-[4px_0_24px_-12px_rgba(16,42,58,0.12)]">
        {/* Header */}
        <div className="h-[60px] shrink-0 flex items-center px-3 border-b border-[#E2E8F0] bg-white">
          <motion.div
            initial={false}
            animate={{
              width: collapsed ? 0 : 156,
              opacity: collapsed ? 0 : 1,
              x: collapsed ? -10 : 0,
            }}
            transition={widthTransition}
            onClick={() => !collapsed && go("/admin")}
            className={`flex items-center gap-2.5 overflow-hidden shrink-0 ${
              collapsed ? "pointer-events-none" : "cursor-pointer"
            }`}
            aria-hidden={collapsed}
          >
            <img src="/vdart-logo.png" alt="VDart" className="h-5 w-auto object-contain shrink-0" />
            <div className="w-px h-4 bg-[#E2E8F0] shrink-0" />
            <img src="/edition18.png" alt="E18" className="h-6 w-auto object-contain shrink-0" />
          </motion.div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="ml-auto w-9 h-9 rounded-[10px] flex items-center justify-center text-[#102A3A] hover:bg-[#F4BE38] hover:text-black transition-colors cursor-pointer"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          ) : (
            <motion.button
              type="button"
              initial={false}
              animate={{
                width: collapsed ? 52 : 34,
              }}
              whileHover={buttonHover}
              whileTap={buttonTap}
              transition={widthTransition}
              onClick={toggleSidebarCollapse}
              onMouseEnter={(e) =>
                showFloatingTooltip(e, collapsed ? "Expand sidebar" : "Collapse sidebar")
              }
              onMouseLeave={hideFloatingTooltip}
              onFocus={(e) =>
                showFloatingTooltip(e, collapsed ? "Expand sidebar" : "Collapse sidebar")
              }
              onBlur={hideFloatingTooltip}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="ml-auto h-9 rounded-[10px] flex items-center justify-center border border-[#E2E8F0] bg-[#F7FAFC] text-[#102A3A] hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] hover:shadow-[0_4px_14px_-2px_rgba(244,190,56,0.45)] transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </motion.button>
          )}
        </div>

        {/* Nav items container */}
        <nav
          aria-label="Admin navigation"
          className="flex-1 px-3 py-4 space-y-4 overflow-y-auto overflow-x-hidden"
        >
          {/* Main Navigation */}
          <div>
            <motion.div
              initial={false}
              animate={{
                opacity: collapsed ? 0 : 1,
                height: collapsed ? 0 : 20,
                marginBottom: collapsed ? 0 : 8,
                x: collapsed ? -6 : 0,
              }}
              transition={labelTransition}
              className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] overflow-hidden whitespace-nowrap"
              aria-hidden={collapsed}
            >
              Navigation
            </motion.div>

            <LayoutGroup id={layoutScopeId}>
              <div className="space-y-1.5">
                {MENU.map((item) => {
                  const active = isActive(item.path);
                  const ItemIcon = item.icon;
                  return (
                    <motion.button
                      key={item.path}
                      type="button"
                      onClick={() => go(item.path)}
                      onMouseEnter={(e) => showFloatingTooltip(e, item.name)}
                      onMouseLeave={hideFloatingTooltip}
                      onFocus={(e) => showFloatingTooltip(e, item.name)}
                      onBlur={hideFloatingTooltip}
                      whileHover={buttonHover}
                      whileTap={buttonTap}
                      aria-label={item.name}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.name : undefined}
                      className={`group relative w-full h-10 p-0 flex items-center rounded-[11px] overflow-hidden cursor-pointer focus-visible:outline-none ${
                        active
                          ? "text-white font-bold"
                          : "text-[#102A3A] font-semibold hover:bg-[#F4BE38] hover:text-black hover:shadow-[0_6px_16px_-4px_rgba(244,190,56,0.48)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={activePillId}
                          transition={activeIndicatorTransition}
                          className="absolute inset-0 rounded-[11px] bg-[#0194B4] shadow-[0_6px_18px_-4px_rgba(1,148,180,0.45)] ring-1 ring-[#98E8DE]/50"
                          aria-hidden="true"
                        />
                      )}

                      {/* Fixed-width icon slot keeps icons locked on one vertical axis in both states */}
                      <span className="relative z-10 w-[52px] h-10 flex items-center justify-center shrink-0">
                        <ItemIcon
                          size={18}
                          strokeWidth={active ? 2.3 : 2}
                          className={
                            active
                              ? "text-[#F4BE38] drop-shadow-[0_0_6px_rgba(244,190,56,0.45)]"
                              : "text-[#01738D] group-hover:text-black"
                          }
                        />
                      </span>

                      <motion.span
                        initial={false}
                        animate={{
                          opacity: collapsed ? 0 : 1,
                          x: collapsed ? -8 : 0,
                        }}
                        transition={labelTransition}
                        className="relative z-10 flex-1 flex items-center justify-between pr-3 whitespace-nowrap overflow-hidden text-left"
                        style={{ pointerEvents: collapsed ? "none" : "auto" }}
                        aria-hidden={collapsed}
                      >
                        <span className="text-xs tracking-[0.01em] truncate">
                          {item.name}
                        </span>
                        {active && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#98E8DE] shadow-[0_0_8px_#98E8DE] shrink-0" />
                        )}
                      </motion.span>
                    </motion.button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          {/* Running Live Session Command Card */}
          {activeSessionCode && (
            <div className="pt-1">
              <AnimatePresence mode="wait" initial={false}>
                {collapsed ? (
                  <motion.div
                    key="live-collapsed"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    transition={labelTransition}
                    className="flex flex-col items-center gap-1.5 pt-2 border-t border-[#E2E8F0]"
                  >
                    <motion.button
                      type="button"
                      onClick={() => go(`/admin/active/${activeSessionCode}`)}
                      onMouseEnter={(e) =>
                        showFloatingTooltip(e, `Live #${activeSessionCode} — Open Console`)
                      }
                      onMouseLeave={hideFloatingTooltip}
                      onFocus={(e) =>
                        showFloatingTooltip(e, `Live #${activeSessionCode} — Open Console`)
                      }
                      onBlur={hideFloatingTooltip}
                      whileHover={buttonHover}
                      whileTap={buttonTap}
                      aria-label={`Open live console for session ${activeSessionCode}`}
                      className="relative w-[52px] h-10 rounded-[11px] bg-[#E6F7FA] border border-[#0194B4]/40 text-[#0194B4] hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] flex items-center justify-center shadow-sm cursor-pointer"
                    >
                      <MonitorPlay size={17} />
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#16A34A] ring-2 ring-white" />
                    </motion.button>
                    <motion.button
                      type="button"
                      onClick={openProjectorScreen}
                      onMouseEnter={(e) => showFloatingTooltip(e, "Open Projector Screen")}
                      onMouseLeave={hideFloatingTooltip}
                      onFocus={(e) => showFloatingTooltip(e, "Open Projector Screen")}
                      onBlur={hideFloatingTooltip}
                      whileHover={buttonHover}
                      whileTap={buttonTap}
                      aria-label="Open Presentation Screen in New Tab"
                      className="w-[52px] h-9 rounded-[11px] bg-[#F7FAFC] border border-[#E2E8F0] text-[#102A3A] hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] flex items-center justify-center cursor-pointer"
                    >
                      <Tv size={16} />
                    </motion.button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="live-expanded"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={labelTransition}
                  >
                    <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#16A34A] shadow-[0_0_6px_rgba(22,163,74,0.6)]" />
                        Live Session
                      </span>
                      <span className="text-[9px] text-[#102A3A] bg-[#FFF6D9] border border-[#F4BE38] px-2 py-0.5 rounded-full font-extrabold">
                        ACTIVE
                      </span>
                    </div>

                    <div className="bg-[#F2FBFC] border border-[#98E8DE] rounded-[14px] p-3 shadow-[0_4px_16px_-6px_rgba(1,148,180,0.18)] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[9px] text-[#64748B] uppercase tracking-wider font-bold">
                            Room PIN
                          </div>
                          <div className="text-sm font-extrabold font-mono text-[#0194B4] tracking-wider">
                            #{activeSessionCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={copySessionLink}
                          title="Copy Participant Join Link"
                          className="p-1.5 bg-white border border-[#E2E8F0] hover:bg-[#F4BE38] hover:border-[#F4BE38] rounded-[9px] text-[#102A3A] hover:text-black text-xs flex items-center gap-1 cursor-pointer"
                        >
                          {copied ? (
                            <>
                              <Check size={13} className="text-[#16A34A]" />
                              <span className="text-[10px] font-bold text-[#16A34A]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span className="text-[10px] font-bold">Share</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => go(`/admin/active/${activeSessionCode}`)}
                          className="qm-btn-teal w-full min-h-[38px] px-2 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          Console
                        </button>
                        <button
                          type="button"
                          onClick={openProjectorScreen}
                          className="qm-btn-teal w-full min-h-[38px] px-2 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          title="Open Presentation Screen in New Tab"
                        >
                          <Tv size={12} />
                          Projector
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </nav>

        {/* System Status Banner */}
        <div
          className="h-9 shrink-0 px-3 border-t border-[#E2E8F0] bg-[#F7FAFC] flex items-center text-[10px] font-mono overflow-hidden"
          onMouseEnter={(e) => showFloatingTooltip(e, "Server Synced · Edition 18")}
          onMouseLeave={hideFloatingTooltip}
        >
          <span className="w-[52px] flex items-center justify-center shrink-0">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] shadow-[0_0_8px_rgba(152,232,222,0.9)]" />
          </span>
          <motion.div
            initial={false}
            animate={{
              opacity: collapsed ? 0 : 1,
              x: collapsed ? -8 : 0,
            }}
            transition={labelTransition}
            className="flex-1 flex items-center justify-between pr-1 whitespace-nowrap overflow-hidden"
            aria-hidden={collapsed}
          >
            <span className="text-[#102A3A] font-semibold">Server Synced</span>
            <span className="text-[#01738D] font-bold">Edition 18</span>
          </motion.div>
        </div>

        {/* Footer Profile & Logout (anchored at bottom) */}
        <div className="mt-auto shrink-0 px-3 py-3 border-t border-[#E2E8F0] bg-white space-y-2.5">
          <div
            className="flex items-center h-9 overflow-hidden"
            onMouseEnter={(e) => showFloatingTooltip(e, `${username} · Online`)}
            onMouseLeave={hideFloatingTooltip}
          >
            <div className="w-[52px] h-9 flex items-center justify-center shrink-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#E6F7FA] border border-[#0194B4]/30 flex items-center justify-center text-[#0194B4] text-xs font-extrabold shadow-[0_2px_8px_rgba(1,148,180,0.14)]">
                {username[0].toUpperCase()}
              </div>
            </div>
            <motion.div
              initial={false}
              animate={{
                opacity: collapsed ? 0 : 1,
                x: collapsed ? -8 : 0,
              }}
              transition={labelTransition}
              className="min-w-0 flex-1 pr-1 overflow-hidden whitespace-nowrap"
              aria-hidden={collapsed}
            >
              <p className="text-xs font-bold text-[#102A3A] truncate leading-none">{username}</p>
              <p className="text-[10px] text-[#16A34A] font-semibold leading-none mt-1 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] inline-block" />
                Online
              </p>
            </motion.div>
          </div>

          <motion.button
            type="button"
            onClick={() => setLogoutModal(true)}
            onMouseEnter={(e) => showFloatingTooltip(e, "Sign Out")}
            onMouseLeave={hideFloatingTooltip}
            onFocus={(e) => showFloatingTooltip(e, "Sign Out")}
            onBlur={hideFloatingTooltip}
            whileHover={buttonHover}
            whileTap={buttonTap}
            aria-label="Sign Out"
            title={collapsed ? "Sign Out" : undefined}
            className="group w-full h-9 p-0 flex items-center rounded-[10px] border border-[#E2E8F0] bg-white hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] hover:shadow-[0_4px_14px_-4px_rgba(244,190,56,0.5)] text-[#102A3A] text-xs font-semibold overflow-hidden cursor-pointer"
          >
            <span className="w-[52px] h-9 flex items-center justify-center shrink-0">
              <LogOut size={15} className="text-[#64748B] group-hover:text-black" />
            </span>
            <motion.span
              initial={false}
              animate={{
                opacity: collapsed ? 0 : 1,
                x: collapsed ? -8 : 0,
              }}
              transition={labelTransition}
              className="whitespace-nowrap overflow-hidden pr-3"
              aria-hidden={collapsed}
            >
              Sign Out
            </motion.span>
          </motion.button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent animated sidebar */}
      <motion.aside
        ref={sidebarRef}
        initial={false}
        animate={{
          width: isSidebarCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
        }}
        transition={widthTransition}
        className="hidden md:flex md:sticky md:top-0 md:h-screen md:shrink-0 z-[1000]"
      >
        {renderNavContent({ collapsed: isSidebarCollapsed, isMobile: false })}
      </motion.aside>

      {/* Collapsed desktop floating tooltip */}
      <AnimatePresence>
        {isSidebarCollapsed && tooltip && (
          <motion.div
            key={tooltip.label}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -4 }}
            transition={{ duration: 0.14, ease: MOTION_EASE }}
            style={{
              position: "fixed",
              top: tooltip.top,
              left: tooltip.left,
              transform: "translateY(-50%)",
              zIndex: 1300,
            }}
            className="hidden md:flex items-center pointer-events-none px-2.5 py-1.5 rounded-lg bg-[#102A3A] text-white text-[11px] font-bold shadow-[0_8px_20px_rgba(16,42,58,0.28)] border border-[#98E8DE]/30 whitespace-nowrap"
          >
            {tooltip.label}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile hamburger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed top-2.5 left-3 z-[1100] w-10 h-10 p-0 bg-white text-[#102A3A] border border-[#E2E8F0] rounded-[10px] shadow-md hover:bg-[#F4BE38] hover:border-[#F4BE38] hover:text-black flex items-center justify-center active:scale-95 cursor-pointer"
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
      >
        <Menu size={20} />
      </button>

      {/* Mobile animated drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-[1200] flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={shouldReduceMotion ? { duration: 0.05 } : { duration: 0.22 }}
              className="absolute inset-0 bg-[#102A3A]/55 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={shouldReduceMotion ? { opacity: 0 } : { x: "-100%" }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: "-100%" }}
              transition={widthTransition}
              className="relative z-10 h-full w-[256px] max-w-[82vw] shadow-2xl"
            >
              {renderNavContent({
                collapsed: false,
                isMobile: true,
                onClose: () => setMobileOpen(false),
              })}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Logout confirm modal */}
      <AnimatePresence>
        {logoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0.05 } : { duration: 0.18 }}
            className="fixed inset-0 bg-[#102A3A]/55 backdrop-blur-sm flex items-center justify-center z-[1300] p-4"
            onClick={() => setLogoutModal(false)}
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={labelTransition}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl p-5 w-full max-w-[290px] shadow-2xl border border-[#E2E8F0] text-center"
            >
              <p className="text-[#102A3A] font-bold text-sm mb-1">Sign out?</p>
              <p className="text-[#64748B] text-xs mb-4">You&apos;ll need to log in again.</p>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setLogoutModal(false)}
                  className="flex-1 min-h-[40px] px-4 rounded-[10px] bg-white border border-[#0194B4] text-[#0194B4] text-xs font-semibold hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoutModal(false);
                    localStorage.removeItem("authToken");
                    navigate("/admin-login");
                  }}
                  className="flex-1 min-h-[40px] px-4 rounded-[10px] bg-[#DC2626] text-white text-xs font-semibold hover:bg-[#B91C1C] cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

export default AdminSidebar;

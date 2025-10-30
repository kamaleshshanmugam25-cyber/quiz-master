import { useLocation, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import DashboardIcon from "@mui/icons-material/Dashboard";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import LiveTvIcon from "@mui/icons-material/LiveTv";
import { useAdminUI } from "../context/AdminUIContext";
import { Modal, Box, Typography } from "@mui/material";
import QuizIcon from "@mui/icons-material/Quiz";


export default function AdminSidebar() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const [openLogoutModal, setOpenLogoutModal] = useState(false);

  const username = (() => {
    try {
      const u = localStorage.getItem("adminUsername");
      if (u && typeof u === "string" && u.trim().length > 0) return u;
    } catch {}
    return ("Admin");
  })();
  const handleLogoutClick = () => setOpenLogoutModal(true);
  const handleLogoutConfirm = () => {
    localStorage.removeItem("authToken");
    setOpenLogoutModal(false);
    navigate("/admin-login");
  };

   const logout = () => {
    try {
      localStorage.removeItem("authToken");
      // Optional: clear cached admin username so login screen is clean next time
      // localStorage.removeItem("adminUsername");
    } catch {}
    setOpen(false);
    navigate("/admin-login");
  };
  const location = useLocation();
 
  // Sidebar is permanently expanded
  const sidebarWidth = 260;

  // No auto-collapse; sidebar is always visible

  const menuItems = [
    { 
      name: "Dashboard", 
      icon: <DashboardIcon />, 
      path: "/admin",
      onClick: () => navigate("/admin") 
    },
    { 
      name: "Create Quiz", 
      icon: <QuizIcon />, 
      path: "/admin/create-quiz",
      onClick: () => navigate("/admin/create-quiz")  
    },
    { 
      name: "Host Live", 
      icon: <LiveTvIcon />, 
      path: "/admin/quiz-management",
      onClick: () => navigate("/admin/quiz-management") 
    },
    { 
      name: "Library", 
      icon: <LibraryBooksIcon />, 
      path: "/admin/library",
      onClick: () => navigate("/admin/library") 
    },
    // { 
    //   name: "Reports", 
    //   icon: <AssessmentIcon />, 
    //   path: "/admin/reports",
    //   onClick: () => navigate("/admin/reports") 
    // },
    // { 
    //   name: "Settings", 
    //   icon: <SettingsIcon />, 
    //   path: "/admin/settings",
    //   onClick: () => navigate("/admin/settings") 
    // }
  ];

  // Check if current path matches menu item
  const isActive = (path) => {
    if (path === "/admin") {
      return location.pathname === "/admin";
    }
    return location.pathname.startsWith(path);
  };

  // No mobile drawer; render the same permanent sidebar across viewports

  // Desktop Sidebar - Now extends to full page height
  return (
    <div className="fixed top-0 left-0 min-h-screen h-full w-[260px] bg-[var(--sidebar-bg)] backdrop-blur-[10px] border-r border-[var(--card-border)] z-[1000] overflow-auto transition-all duration-300 flex flex-col shadow-[0_4px_20px_var(--shadow-medium)]">
      {/* Desktop Header */}
      <div className="flex items-center justify-between p-[14px] border-b border-[var(--card-border)] text-[var(--sidebar-text)] min-h-[72px] flex-shrink-0">
        <div className="flex items-center gap-6 min-w-0 overflow-hidden">
          <img
            src="/vdart-logo.png"
            alt="VDart"
            className="h-[30px] w-auto ml-1 block object-contain flex-shrink-0"
          />
          <img
            src="/edition17.png"
            alt="Edition 17"
            className="h-[40px] ml-0 w-auto block object-contain opacity-95 flex-shrink max-w-full"
          />
        </div>
      </div>

      {/* Menu Items - grows with content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[var(--text-muted)]/20 hover:scrollbar-thumb-[var(--text-muted)]/30">
        <nav className="py-4">
          {menuItems.map((item) => {
            const active = isActive(item.path);
            return (
              <div key={item.name} className="mx-2 my-1 rounded-lg">
                <button
                  onClick={item.onClick}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ease-in-out
                    ${active 
                      ? 'bg-[var(--sidebar-active)] text-[var(--text-primary)] border-l-4 border-[var(--accent-yellow)] font-bold shadow-[0_2px_8px_var(--shadow-light)]' 
                      : 'text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--text-primary)] hover:translate-x-1 hover:border-l-4 hover:border-[var(--accent-yellow)]/50'
                    }
                  `}
                >
                  <span className={`min-w-[24px] flex items-center justify-center transition-colors duration-200 ${active ? 'text-[var(--text-primary)]' : 'text-[var(--sidebar-text)]'}`}>
                    {item.icon}
                  </span>
                  <span className="font-bold text-base">
                    {item.name}
                  </span>
                </button>
              </div>
            );
          })}
        </nav>
      </div>
      {/* User Profile Section - Fixed at bottom */}
<div className="border-t border-[rgba(28,70,132,0.1)] px-3.5 py-4 flex-shrink-0 bg-[var(--admin-side-bg)]">
  {/* Username Display */}
  <div className="flex items-center gap-1.5 mb-2 text-[rgba(16,15,15,0.7)] text-sm font-medium">
    <div className="w-7 h-7 rounded-full bg-[rgba(6,6,6,0.299)] flex items-center justify-center flex-shrink-0">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="text-white"
      >
        <circle cx="12" cy="8" r="3.75" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4.5 19c0-3.6 3.9-5.4 7.5-5.4S19.5 15.4 19.5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
    <div className="text-[rgba(26,25,25,0.7)] font-semibold text-lg overflow-hidden text-ellipsis whitespace-nowrap">
      {username}
    </div>
  </div>
  
  {/* Logout Button */}
  <button
    onClick={handleLogoutClick}
    className="w-full bg-red-600 text-white border-none rounded-lg py-3 px-4 text-sm font-semibold cursor-pointer transition-all duration-200 ease-in-out flex items-center justify-center gap-1 hover:bg-red-700 hover:transform hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(220,38,38,0.3)] active:transform active:translate-y-0 active:shadow-[0_2px_6px_rgba(220,38,38,0.2)]"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="flex-shrink-0"
    >
      <path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="16,17 21,12 16,7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="21"
        y1="12"
        x2="9"
        y2="12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    Logout
  </button>
  {/* Logout Confirmation Modal */}
  <Modal
    open={openLogoutModal}
    onClose={() => setOpenLogoutModal(false)}
    aria-labelledby="logout-modal-title"
    aria-describedby="logout-modal-description"
  >
    <Box
      sx={{
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        bgcolor: "background.paper",
        boxShadow: 24,
        p: 4,
        borderRadius: 2,
        minWidth: 600,
      }}
    >
      <Typography id="logout-modal-title" variant="h6" mb={2}>
        Confirm Logout
      </Typography>
      <Typography id="logout-modal-description" mb={3}>
        Are you sure you want to logout?
      </Typography>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
  <button
    onClick={() => setOpenLogoutModal(false)}
    style={{
      background: "#f3f4f6",
      color: "#111827",
      border: "none",
      borderRadius: 8,
      padding: "6px 6px",
      fontWeight: 500,
      fontSize: 14,
      cursor: "pointer",
      transition: "background 0.15s ease",
    }}
    onMouseEnter={(e) => (e.currentTarget.style.background = "#e5e7eb")}
    onMouseLeave={(e) => (e.currentTarget.style.background = "#f3f4f6")}
  >
    Cancel
  </button>
        <button
          style={{
            backgroundColor: "red",
            color: "#fff",
            padding: "8px 46px",
            borderRadius: "6px",
            border: "none",
            cursor: "pointer",
          }}
          onClick={handleLogoutConfirm}
        >
          Logout
        </button>
      </Box>
    </Box>
  </Modal>
</div>
    </div>
  );
}
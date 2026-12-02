import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export const SIDEBAR_EXPANDED_WIDTH = 228;
export const SIDEBAR_COLLAPSED_WIDTH = 76;

const AdminUIContext = createContext({
  isSidebarOpen: false,
  setIsSidebarOpen: () => {},
  isSidebarCollapsed: false,
  setIsSidebarCollapsed: () => {},
  toggleSidebarCollapse: () => {},
  theme: "light",
  setTheme: () => {},
});

const AdminLayoutScopeContext = createContext(false);

/**
 * Provides persistent admin UI state (sidebar expand/collapse, mobile drawer, theme).
 */
export function AdminUIProvider({ children }) {
  const storedOpen =
    typeof window !== "undefined" ? localStorage.getItem("adminSidebarOpen") : null;
  const initialOpen = storedOpen === null ? false : storedOpen === "true";
  const [isSidebarOpen, setIsSidebarOpen] = useState(initialOpen);

  const storedCollapsed =
    typeof window !== "undefined" ? localStorage.getItem("adminSidebarCollapsed") : null;
  const initialCollapsed = storedCollapsed === "true";
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(initialCollapsed);

  // Dark mode commented out - force light theme
  const initialTheme = "light";
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    try {
      localStorage.setItem("adminSidebarOpen", String(isSidebarOpen));
    } catch {}
  }, [isSidebarOpen]);

  useEffect(() => {
    try {
      localStorage.setItem("adminSidebarCollapsed", String(isSidebarCollapsed));
    } catch {}
  }, [isSidebarCollapsed]);

  const toggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);

  // Dark mode commented out - force light theme
  useEffect(() => {
    setTheme("light");
  }, []);

  // Apply light theme only - dark mode commented out
  useEffect(() => {
    if (typeof document === "undefined") return;

    const root = document.documentElement;

    // Force light theme
    root.setAttribute("data-theme", "light");
    document.body.style.background = "#f8fafc";
    document.body.style.color = "#374151";
  }, [theme]);

  const value = useMemo(
    () => ({
      isSidebarOpen,
      setIsSidebarOpen,
      isSidebarCollapsed,
      setIsSidebarCollapsed,
      toggleSidebarCollapse,
      theme,
      setTheme,
    }),
    [isSidebarOpen, isSidebarCollapsed, toggleSidebarCollapse, theme]
  );

  return (
    <AdminUIContext.Provider value={value}>
      {children}
    </AdminUIContext.Provider>
  );
}

/**
 * Marks nested routes as hosted inside the persistent AdminLayout shell so child pages
 * do not render duplicate sidebars or extra left offsets.
 */
export function AdminLayoutScopeProvider({ children }) {
  return (
    <AdminLayoutScopeContext.Provider value={true}>
      {children}
    </AdminLayoutScopeContext.Provider>
  );
}

export function useAdminUI() {
  return useContext(AdminUIContext);
}

export function useIsInsideAdminLayout() {
  return useContext(AdminLayoutScopeContext);
}

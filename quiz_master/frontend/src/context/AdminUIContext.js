import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const AdminUIContext = createContext({
  isSidebarOpen: false,
  setIsSidebarOpen: () => {},
  theme: "light",
  setTheme: () => {}
});

export function AdminUIProvider({ children }) {
  const stored = typeof window !== "undefined" ? localStorage.getItem("adminSidebarOpen") : null;
  const initial = stored === null ? false : stored === "true";
  const [isSidebarOpen, setIsSidebarOpen] = useState(initial);

  // Dark mode commented out - force light theme
  const initialTheme = "light";

  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    localStorage.setItem("adminSidebarOpen", String(isSidebarOpen));
  }, [isSidebarOpen]);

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
    () => ({ isSidebarOpen, setIsSidebarOpen, theme, setTheme }),
    [isSidebarOpen, theme]
  );
  return (
    <AdminUIContext.Provider value={value}>
      {children}
    </AdminUIContext.Provider>
  );
}

export function useAdminUI() {
  return useContext(AdminUIContext);
}


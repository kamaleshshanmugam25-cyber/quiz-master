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

  // Theme handling (persisted with adminSettings.theme if present)
  const initialTheme = (() => {
    if (typeof window === "undefined") return "light";
    try {
      const raw = localStorage.getItem("adminSettings");
      if (!raw) return "light";
      const parsed = JSON.parse(raw);
      return parsed.theme === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  })();

  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    localStorage.setItem("adminSidebarOpen", String(isSidebarOpen));
  }, [isSidebarOpen]);

  // Apply theme as CSS variables on documentElement and change page background
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    const applyLight = () => {
      root.style.setProperty("--admin-bg", "linear-gradient(135deg,#6a11cb,#2575fc)");
      root.style.setProperty("--admin-surface", "#ffffff");
      root.style.setProperty("--admin-surface-text", "#1f2937");
      root.style.setProperty("--admin-heading", "#1e3a8a");
      root.style.setProperty("--admin-muted", "#6b7280");
      root.style.setProperty("--admin-link", "#2563eb");
      root.style.setProperty("--admin-on-bg", "#ffffff");
      // prominent headings shown over background (outside cards)
      root.style.setProperty("--admin-hero", "#1d1d1f");
    };

    const applyDark = () => {
      root.style.setProperty("--admin-bg", "#0b0f19");
      root.style.setProperty("--admin-surface", "#111827");
      root.style.setProperty("--admin-surface-text", "#e5e7eb");
      root.style.setProperty("--admin-heading", "#93c5fd");
      root.style.setProperty("--admin-muted", "#9ca3af");
      root.style.setProperty("--admin-link", "#60a5fa");
      root.style.setProperty("--admin-on-bg", "#e5e7eb");
      // prominent headings over dark background (avoid pure white)
      root.style.setProperty("--admin-hero", "#9bd0ff");
    };

    if (theme === "dark") applyDark();
    else applyLight();

    // update body background and default text color outside main content
    const styles = getComputedStyle(root);
    document.body.style.background = styles.getPropertyValue("--admin-bg");
    document.body.style.color = styles.getPropertyValue("--admin-on-bg");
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



import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const AdminUIContext = createContext({
  isSidebarOpen: false,
  setIsSidebarOpen: () => {}
});

export function AdminUIProvider({ children }) {
  const stored = typeof window !== "undefined" ? localStorage.getItem("adminSidebarOpen") : null;
  const initial = stored === null ? false : stored === "true";
  const [isSidebarOpen, setIsSidebarOpen] = useState(initial);

  useEffect(() => {
    localStorage.setItem("adminSidebarOpen", String(isSidebarOpen));
  }, [isSidebarOpen]);

  const value = useMemo(() => ({ isSidebarOpen, setIsSidebarOpen }), [isSidebarOpen]);

  return (
    <AdminUIContext.Provider value={value}>
      {children}
    </AdminUIContext.Provider>
  );
}

export function useAdminUI() {
  return useContext(AdminUIContext);
}



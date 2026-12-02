import React, { useEffect, useMemo, useState } from "react";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI, useIsInsideAdminLayout } from "../context/AdminUIContext";
import SettingsIcon from "@mui/icons-material/Settings";

export default function AdminSettings() {
  const ui = useAdminUI();
  const isInsideAdminLayout = useIsInsideAdminLayout();

  const stored = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("adminSettings") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [theme, setTheme] = useState(stored.theme || ui.theme || "light");
  const [timeLimit, setTimeLimit] = useState(stored.timeLimit || 20);
  const [saved, setSaved] = useState(false);

  const save = () => {
    const payload = { theme, timeLimit: Number(timeLimit) || 0 };
    localStorage.setItem("adminSettings", JSON.stringify(payload));
    ui.setTheme(theme);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  useEffect(() => {
    ui.setTheme(theme);
  }, [theme]);

  return (
    <div className={`${isInsideAdminLayout ? "flex-1" : "min-h-screen"} bg-gray-100 flex`}>
      {!isInsideAdminLayout && <AdminSidebar />}

      <div className="flex-1 ml-0 min-w-0 flex flex-col">

        {/* HEADER */}
        <header className="sticky top-0 z-40 bg-white border-b border-gray-200 pl-16 pr-4 md:px-8 py-3 min-h-[60px] flex items-center gap-3 shadow-sm">
          <SettingsIcon sx={{ fontSize: 18 }} className="text-[#172B3A]" />
          <h1 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
            Admin <span className="text-[#172B3A]">Settings</span>
          </h1>
        </header>

        {/* CONTENT */}
        <main className="flex-1 p-4 md:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-800">Preferences</h2>
            <p className="text-gray-500 text-sm mt-1">Manage quiz system preferences</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm max-w-lg space-y-6">

            {/* Theme */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Theme</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0194B4]"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>

            {/* Time Limit */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Default Time Limit (seconds)
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
                className="w-40 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0194B4]"
              />
            </div>

            {/* Info */}
            <div className="bg-[#E6F7FA] border border-[#E2E8F0] rounded-xl p-4 text-sm text-[#01738D]">
              These settings apply globally to quiz creation and runtime behavior.
            </div>

            {/* Save */}
            <div className="flex items-center gap-3">
              <button
                onClick={save}
                className="bg-[#F4BE38] text-[#172B3A] border border-[#0194B4] hover:bg-[#0194B4] px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm"
              >
                Save Settings
              </button>
              {saved && (
                <span className="text-sm text-green-600 font-semibold">Saved!</span>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI } from "../context/AdminUIContext";

export default function AdminSettings() {
  const ui = useAdminUI();
  const stored = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("adminSettings") || "{}"); } catch { return {}; }
  }, []);

  const [theme, setTheme] = useState(stored.theme || ui.theme || "light");
  const [shuffle, setShuffle] = useState(Boolean(stored.shuffle));
  const [timeLimit, setTimeLimit] = useState(Number.isFinite(stored.timeLimit) ? stored.timeLimit : 20);
  const [negative, setNegative] = useState(Boolean(stored.negative));

  const save = () => {
    const payload = { theme, shuffle, timeLimit: Number(timeLimit) || 0, negative };
    localStorage.setItem("adminSettings", JSON.stringify(payload));
    ui.setTheme(theme);
    // Placeholder for backend integration
    // eslint-disable-next-line no-console
    console.log("Saved Admin Settings:", payload);
    alert("Settings saved (check console)");
  };

   // keep background synced while editing
  useEffect(() => {
    ui.setTheme(theme);
  }, [theme]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--admin-bg)",
      padding: 20,
      position: "relative",
      overflow: "hidden"
    }}>
      <AdminSidebar />

      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div style={{
          background: "#fff",
          borderRadius: 12,
          padding: 24,
          boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
          marginTop: 24
        }}>
          <h2 style={{ marginTop: 0, marginBottom: 16, color: "#1e3a8a" }}>Settings</h2>
          <p style={{ marginTop: 0, marginBottom: 24, color: "#374151" }}>Configure admin preferences for the quiz experience.</p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontWeight: 600, color: "#374151" }}>Theme</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  outline: "none"
                }}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>

            {/* <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 12, border: "1px solid #e5e7eb", borderRadius: 8 }}>
              <div>
                <div style={{ fontWeight: 600, color: "#374151" }}>Shuffle Questions</div>
                <div style={{ color: "#6b7280", fontSize: 14 }}>Randomize the order of questions for participants.</div>
              </div>
              <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />
            </div> */}

            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontWeight: 600, color: "#374151" }}>Default Time Limit (seconds)</label>
              <input
                type="number"
                min={5}
                max={300}
                value={timeLimit}
                onChange={(e) => setTimeLimit(parseInt(e.target.value, 10) || 0)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  outline: "none",
                  width: 200
                }}
              />
            </div>

            {/* <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 12, border: "1px solid #e5e7eb", borderRadius: 8 }}>
              <div>
                <div style={{ fontWeight: 600, color: "#374151" }}>Negative Marking</div>
                <div style={{ color: "#6b7280", fontSize: 14 }}>Deduct points for incorrect answers.</div>
              </div>
              <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} />
            </div> */}
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
            <button
              onClick={save}
              style={{
                background: "#10b981",
                color: "#fff",
                padding: "12px 20px",
                borderRadius: 10,
                border: "none",
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 6px 16px rgba(16, 185, 129, 0.3)",
                transition: "transform 0.15s ease"
              }}
              onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.98)"; }}
              onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}



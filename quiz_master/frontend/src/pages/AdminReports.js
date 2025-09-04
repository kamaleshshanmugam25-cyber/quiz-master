import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdminSidebar from "../components/AdminSidebar";

export default function AdminReports() {
  const token = useMemo(() => localStorage.getItem("authToken"), []);
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Data from backend
  const [participants, setParticipants] = useState([]); // [{ username, score, time_seconds }]
  const [registeredCount, setRegisteredCount] = useState(0);

  // Derived stats
  const totalParticipants = participants.length;
  const highestScore = participants.reduce((m, p) => Math.max(m, Number(p.score || 0)), 0);
  const averageScore = totalParticipants === 0 ? 0 : Math.round((participants.reduce((s, p) => s + Number(p.score || 0), 0) / totalParticipants) * 10) / 10;
  const present = totalParticipants;
  const absent = Math.max(0, (registeredCount || 0) - present);

  // Bar chart distribution (0-100 grouped by 10s)
  const distribution = useMemo(() => {
    const bins = new Array(10).fill(0);
    participants.forEach(p => {
      const s = Math.max(0, Math.min(100, Number(p.score || 0)));
      const idx = Math.min(9, Math.floor(s / 10));
      bins[idx] += 1;
    });
    return bins; // 10 bins for 0-9,10-19,...,90-100
  }, [participants]);

  // Leaderboard rows sorted and ranked
  const leaderboard = useMemo(() => {
    const eligible = participants.filter((p) => {
      const s = Number(p.score || 0);
      const t = Number(p.time_seconds || p.time || 0);
      return s > 0 || t > 0; // exclude pure non-participants
    });
    const sorted = [...eligible].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    return sorted.map((p, i) => ({
      username: p.username || p.name || `User ${i + 1}`,
      score: Number(p.score || 0),
      time: formatTime(p.time_seconds || p.time || 0),
      rank: i + 1
    }));
  }, [participants]);

  function formatTime(seconds) {
    const s = Math.max(0, Number(seconds || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  // Load quizzes list
  useEffect(() => {
    const loadQuizzes = async () => {
      try {
        const res = await axios.get("http://localhost:8000/api/quizsets/", { headers: { Authorization: `Token ${token}` } });
        const list = Array.isArray(res.data) ? res.data : [];
        setQuizzes(list);
        if (list.length > 0) setSelectedQuizId(list[0].id);
      } catch (e) {
        // fallback to empty
        setQuizzes([]);
      }
    };
    loadQuizzes();
  }, [token]);

  // Fetch report data on selection
  useEffect(() => {
    if (!selectedQuizId) return;
    const loadReport = async () => {
      setLoading(true);
      setError("");
      try {
        const url = `http://localhost:8000/api/reports/${selectedQuizId}/`;
        const res = await axios.get(url, { headers: { Authorization: `Token ${token}` } });
        // Expected flexible shape:
        // { registered_count, participants: [{ username, score, time_seconds }] }
        const data = res.data || {};
        setRegisteredCount(Number(data.registered_count || data.registered || 0));
        setParticipants(Array.isArray(data.participants) ? data.participants : []);
      } catch (e) {
        const status = e.response?.status;
        const detail = e.response?.data?.detail || e.response?.data?.error || e.message || "Unknown error";
        const msg = status ? `API error: ${status} - ${detail}` : `API error: ${detail}`;
        setError(msg);
        setRegisteredCount(0);
        setParticipants([]);
      } finally {
        setLoading(false);
      }
    };
    loadReport();
  }, [selectedQuizId, token]);

  const download = () => {
    // eslint-disable-next-line no-console
    console.log("Download report for quiz:", selectedQuizId);
    alert("Report download started (placeholder)");
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20,
      position: "relative",
      overflow: "hidden"
    }}>
      <AdminSidebar />

      <div style={{ maxWidth: 1200, margin: "0 auto", marginTop: 12 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, color: "#fff" }}>Reports</h2>
          <button
            onClick={download}
            style={{
              background: "#10b981",
              color: "#fff",
              padding: "10px 16px",
              borderRadius: 10,
              border: "none",
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 6px 16px rgba(16, 185, 129, 0.3)"
            }}
          >
            Download Report
          </button>
        </div>

        {/* Card container */}
        <div style={{ background: "#fff", borderRadius: 12, padding: 24, boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
          {/* Quiz selector */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <span style={{ fontWeight: 600, color: "#374151" }}>Select Quiz:</span>
            <select
              value={selectedQuizId || ""}
              onChange={(e) => setSelectedQuizId(Number(e.target.value))}
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb" }}
            >
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>{q.title}</option>
              ))}
            </select>
          </div>

          {/* Summary cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ color: "#6b7280", fontSize: 14 }}>Total Participants</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: "#1f2937" }}>{totalParticipants}</div>
            </div>
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ color: "#6b7280", fontSize: 14 }}>Average Score</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: "#1f2937" }}>{averageScore}</div>
            </div>
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ color: "#6b7280", fontSize: 14 }}>Highest Score</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: "#1f2937" }}>{highestScore}</div>
            </div>
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ color: "#6b7280", fontSize: 14 }}>Present vs Absent</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: "#1f2937" }}>
                {present}/{present + absent}
              </div>
            </div>
          </div>

          {/* Empty state or charts */}
          {(!loading && !error && totalParticipants === 0 && registeredCount === 0) ? (
            <div style={{
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              padding: 24,
              textAlign: "center",
              color: "#6b7280",
              marginBottom: 24
            }}>
              No participants found for this quiz yet.
            </div>
          ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
            {/* Bar chart placeholder */}
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, color: "#111827" }}>Score Distribution</div>
              <div style={{ height: 240, width: "100%", display: "flex", alignItems: "flex-end", gap: 8, overflow: "hidden" }}>
                {distribution.map((count, i) => (
                  <div
                    key={i}
                    title={`${i * 10}-${i === 9 ? 100 : i * 10 + 9}: ${count}`}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      height: Math.max(4, count * 6),
                      background: "#6366f1",
                      borderRadius: 6
                    }}
                  />
                ))}
              </div>
            </div>
            {/* Pie chart placeholder */}
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, color: "#111827" }}>Participation Breakdown</div>
              <div style={{ height: 240, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {/* Simple CSS "pie" ring approximation */}
                <div style={{
                  width: "100%",
                  maxWidth: 220,
                  aspectRatio: "1 / 1",
                  borderRadius: "50%",
                  background: `conic-gradient(#10b981 0 ${present + absent === 0 ? 0 : Math.round((present / (present + absent)) * 360)}deg, #ef4444 0 360deg)`
                }} />
              </div>
            </div>
          </div>
          )}

          {/* Leaderboard table */}
          <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  <th style={{ padding: 12, borderBottom: "1px solid #e5e7eb", fontWeight: 700, color: "#374151" }}>Username</th>
                  <th style={{ padding: 12, borderBottom: "1px solid #e5e7eb", fontWeight: 700, color: "#374151" }}>Score</th>
                  <th style={{ padding: 12, borderBottom: "1px solid #e5e7eb", fontWeight: 700, color: "#374151" }}>Time Taken</th>
                  <th style={{ padding: 12, borderBottom: "1px solid #e5e7eb", fontWeight: 700, color: "#374151" }}>Rank</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={row.rank}>
                    <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6" }}>{row.username}</td>
                    <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6" }}>{row.score}</td>
                    <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6" }}>{row.time}</td>
                    <td style={{ padding: 12, borderBottom: "1px solid #f3f4f6" }}>{row.rank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {loading && (
            <div style={{ marginTop: 12, color: "#6b7280" }}>Loading report...</div>
          )}
          {error && (
            <div style={{ marginTop: 12, color: "#ef4444" }}>{error}</div>
          )}
        </div>
      </div>
    </div>
  );
}



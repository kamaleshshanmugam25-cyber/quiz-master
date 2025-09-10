import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { apiUrl } from "../config";
import AdminSidebar from "../components/AdminSidebar";

export default function AdminReports() {
  const token = useMemo(() => localStorage.getItem("authToken"), []);
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Data from backend
  const [participants, setParticipants] = useState([]); // [{ username, score, time_seconds, submitted }]
  const [totalJoined, setTotalJoined] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);

  // Derived stats
  const totalParticipants = totalJoined; // All users who joined the session
  const submittedParticipants = participants.filter(p => p.submitted);
  const highestScore = submittedParticipants.reduce((m, p) => Math.max(m, Number(p.score || 0)), 0);
  const averageScore = submittedParticipants.length === 0 ? 0 : Math.round((submittedParticipants.reduce((s, p) => s + Number(p.score || 0), 0) / submittedParticipants.length) * 10) / 10;
  const present = presentCount;
  const absent = absentCount;

  // Score distribution (0-1000, 1001-2000, etc.) - only for submitted participants
  const distribution = useMemo(() => {
    if (submittedParticipants.length === 0) {
      return { bins: [0], ranges: [{ min: 0, max: 999, count: 0 }] };
    }
    
    const maxScore = Math.max(...submittedParticipants.map(p => Number(p.score || 0)), 0);
    const rangeSize = 1000; // Each range covers 1000 points
    const numRanges = Math.max(1, Math.ceil((maxScore + 1) / rangeSize)); // At least 1 range
    const bins = new Array(numRanges).fill(0);
    
    submittedParticipants.forEach(p => {
      const score = Math.max(0, Number(p.score || 0));
      const rangeIndex = Math.min(numRanges - 1, Math.floor(score / rangeSize));
      bins[rangeIndex] += 1;
    });
    
    return {
      bins,
      ranges: bins.map((_, i) => ({
        min: i * rangeSize,
        max: (i + 1) * rangeSize - 1,
        count: bins[i]
      }))
    };
  }, [submittedParticipants]);

  // Leaderboard rows - show all participants who joined
  const leaderboard = useMemo(() => {
    // First, show all submitted participants sorted by score
    const submitted = participants.filter(p => p.submitted);
    const sortedSubmitted = [...submitted].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    
    // Then add non-submitted participants
    const nonSubmitted = participants.filter(p => !p.submitted);
    
    // Combine: submitted (with ranks) + non-submitted (with N/A)
    const result = [];
    
    // Add submitted participants with ranks
    sortedSubmitted.forEach((p, i) => {
      result.push({
        username: p.username || p.name || `User ${i + 1}`,
        score: Number(p.score || 0),
        time: formatTime(p.time_seconds || p.time || 0),
        rank: i + 1,
        submitted: true
      });
    });
    
    // Add non-submitted participants with N/A
    nonSubmitted.forEach((p) => {
      result.push({
        username: p.username || p.name || "Unknown User",
        score: 0,
        time: "--",
        rank: "N/A",
        submitted: false
      });
    });
    
    return result;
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
        const res = await axios.get(apiUrl("api/quizsets/"), { headers: { Authorization: `Token ${token}` } });
        const list = Array.isArray(res.data) ? res.data : [];
        setQuizzes(list);
        if (list.length > 0) {
          setSelectedQuizId(list[0].id);
        } else {
          setSelectedQuizId(null);
        }
      } catch (e) {
        console.error("Error loading quiz sets:", e);
        if (e.response?.status === 401 || e.response?.status === 403) {
          console.error("Authentication error - user may need to login again");
        }
        // fallback to empty
        setQuizzes([]);
        setSelectedQuizId(null);
      }
    };
    if (token) {
      loadQuizzes();
    } else {
      console.error("No authentication token found");
      setQuizzes([]);
      setSelectedQuizId(null);
    }
  }, [token]);

  // Fetch report data on selection
  useEffect(() => {
    if (!selectedQuizId) return;
    const loadReport = async () => {
      setLoading(true);
      setError("");
      try {
        const url = apiUrl(`api/reports/${selectedQuizId}/`);
        const res = await axios.get(url, { headers: { Authorization: `Token ${token}` } });
        // Expected shape:
        // { total_joined, present_count, absent_count, participants: [{ username, score, time_seconds, submitted }] }
        const data = res.data || {};
        setTotalJoined(Number(data.total_joined || 0));
        setPresentCount(Number(data.present_count || 0));
        setAbsentCount(Number(data.absent_count || 0));
        setParticipants(Array.isArray(data.participants) ? data.participants : []);
      } catch (e) {
        console.error("Error fetching report data:", e);
        const status = e.response?.status;
        const detail = e.response?.data?.detail || e.response?.data?.error || e.message || "Unknown error";
        const msg = status ? `API error: ${status} - ${detail}` : `API error: ${detail}`;
        setError(msg);
        setTotalJoined(0);
        setPresentCount(0);
        setAbsentCount(0);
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
      background: "var(--admin-bg)",
      padding: 20,
      position: "relative",
      overflow: "hidden"
    }}>
      <AdminSidebar />

      <div style={{ maxWidth: 1200, margin: "0 auto", marginTop: 12 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, color: "var(--admin-on-bg)" }}>Reports</h2>
          {/* <button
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
          </button> */}
        </div>

        {/* Card container */}
        <div style={{ background: "#fff", borderRadius: 12, padding: 24, boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
          {/* Quiz selector */}
          {quizzes.length > 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <span style={{ fontWeight: 600, color: "#374151" }}>Select Quiz:</span>
              <select
                value={selectedQuizId || ""}
              onChange={(e) => {
                const newQuizId = Number(e.target.value);
                setSelectedQuizId(newQuizId);
              }}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb" }}
              >
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>{q.title}</option>
                ))}
              </select>
            </div>
          ) : (
            <div style={{ 
              padding: 20, 
              textAlign: "center", 
              color: "#6b7280", 
              border: "1px solid #e5e7eb", 
              borderRadius: 8, 
              marginBottom: 20 
            }}>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No Quiz Sets Found</div>
              <div style={{ fontSize: 14 }}>
                You haven't created any quiz sets yet. Create a quiz set first to view reports.
              </div>
            </div>
          )}

          {/* Only show report content if there are quiz sets */}
          {quizzes.length > 0 && (
            <>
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
          {(!loading && !error && totalParticipants === 0) ? (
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
            {/* Score Distribution Chart */}
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, color: "#111827" }}>Score Distribution</div>
              {submittedParticipants.length === 0 ? (
                <div style={{ 
                  height: 200, 
                  display: "flex", 
                  alignItems: "center", 
                  justifyContent: "center", 
                  color: "#6b7280",
                  fontSize: 14,
                  flexDirection: "column",
                  gap: 8
                }}>
                  <div>No submitted participants to display</div>
                  <div style={{ fontSize: 12, color: "#9ca3af" }}>
                    Chart will appear when participants submit their answers
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ height: 200, width: "100%", display: "flex", alignItems: "flex-end", gap: 4, overflow: "hidden", marginBottom: 12 }}>
                    {distribution.bins.map((count, i) => {
                      const maxCount = Math.max(...distribution.bins, 1);
                      const height = Math.max(4, (count / maxCount) * 180);
                      return (
                        <div
                          key={i}
                          title={`${distribution.ranges[i].min}-${distribution.ranges[i].max}: ${count} participants`}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            height: height,
                            background: count > 0 ? "#6366f1" : "#e5e7eb",
                            borderRadius: 4,
                            transition: "all 0.3s ease"
                          }}
                        />
                      );
                    })}
                  </div>
                  {/* Range labels */}
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#6b7280", marginTop: 8 }}>
                    {distribution.ranges.map((range, i) => (
                      <div key={i} style={{ textAlign: "center", flex: 1 }}>
                        <div style={{ fontWeight: 600, color: "#374151" }}>{range.count}</div>
                        <div style={{ fontSize: 10, marginTop: 2 }}>
                          {range.min}-{range.max}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Pie chart placeholder */}
            <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, color: "#111827" }}>Participation Breakdown</div>
              <div style={{ height: 240, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", position: "relative" }}>
                {/* Simple CSS "pie" ring approximation */}
                <div style={{
                  width: "100%",
                  maxWidth: 220,
                  aspectRatio: "1 / 1",
                  borderRadius: "50%",
                  background: `conic-gradient(#10b981 0 ${totalParticipants === 0 ? 0 : Math.round((present / totalParticipants) * 360)}deg, #ef4444 0 360deg)`
                }} />
                {/* Add labels */}
                <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 8, fontSize: 14, fontWeight: 600, right: 20, top: "50%", transform: "translateY(-50%)" }}>
                  <div style={{ color: "#10b981" }}>Present: {present}</div>
                  <div style={{ color: "#ef4444" }}>Absent: {absent}</div>
                  <div style={{ color: "#6b7280", fontSize: 12 }}>
                    {totalParticipants > 0 ? `${Math.round((present / totalParticipants) * 100)}% / ${Math.round((absent / totalParticipants) * 100)}%` : "0% / 0%"}
                  </div>
                </div>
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
          
            </>
          )}
        </div>
      </div>
    </div>
  );
}
import { useEffect, useMemo, useState } from "react";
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
  const [participants, setParticipants] = useState([]);
  const [totalJoined, setTotalJoined] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);

  // Derived stats
  const totalParticipants = totalJoined;
  const submittedParticipants = participants.filter(p => p.submitted);
  const highestScore = submittedParticipants.reduce((m, p) => Math.max(m, Number(p.score || 0)), 0);
  const averageScore = submittedParticipants.length === 0 ? 0 : Math.round((submittedParticipants.reduce((s, p) => s + Number(p.score || 0), 0) / submittedParticipants.length) * 10) / 10;
  const present = presentCount;
  const absent = absentCount;

  // Score distribution
  const distribution = useMemo(() => {
    if (submittedParticipants.length === 0) {
      return { bins: [0], ranges: [{ min: 0, max: 999, count: 0 }] };
    }

    const maxScore = Math.max(...submittedParticipants.map(p => Number(p.score || 0)), 0);
    const rangeSize = 1000;
    const numRanges = Math.max(1, Math.ceil((maxScore + 1) / rangeSize));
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

  // Leaderboard rows
  const leaderboard = useMemo(() => {
    const submitted = participants.filter(p => p.submitted);
    const sortedSubmitted = [...submitted].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    const nonSubmitted = participants.filter(p => !p.submitted);
    const result = [];

    sortedSubmitted.forEach((p, i) => {
      result.push({
        username: p.username || p.name || `User ${i + 1}`,
        score: Number(p.score || 0),
        time: formatTime(p.time_seconds || p.time || 0),
        rank: i + 1,
        submitted: true
      });
    });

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
        const res = await axios.get(apiUrl("api/quizsets/"), {
          headers: { Authorization: `Token ${token}` }
        });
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
        const res = await axios.get(url, {
          headers: { Authorization: `Token ${token}` }
        });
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
    console.log("Download report for quiz:", selectedQuizId);
    alert("Report download started (placeholder)");
  };

  return (
    <div className="flex min-h-screen w-full bg-[var(--admin-bg)]">
      {/* Fixed Sidebar */}
      <div className="w-full sm:w-[260px] flex-shrink-0 bg-[var(--sidebar-bg)] min-h-screen relative sm:fixed top-0 left-0 z-[1000] overflow-y-auto">
        <AdminSidebar />
      </div>

      {/* Main Content Area */}
      <div className="ml-0 sm:ml-[260px] w-full sm:w-[calc(100%-260px)] min-h-screen max-h-screen overflow-y-auto flex flex-col">

        <div className="max-w-7xl mx-auto py-8 sm:py-12 md:py-16 px-8 sm:px-12 md:px-16 relative z-10">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 md:mb-12 gap-8">
            <h2 className="m-0 text-[var(--admin-heading)] text-[clamp(1.5rem,5vw,2rem)]">
              Reports
            </h2>
          </div>

          {/* Card container */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg md:rounded-xl p-8 sm:p-12 md:p-16 shadow-[0_10px_30px_var(--shadow-medium)] transition-colors duration-300">
            {/* Quiz selector */}
            {quizzes.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 mb-8 md:mb-12">
                <span className="font-semibold text-[var(--text-primary)] text-[clamp(0.875rem,2vw,1rem)]">
                  Select Quiz:
                </span>
                <select
                  value={selectedQuizId || ""}
                  onChange={(e) => {
                    const newQuizId = Number(e.target.value);
                    setSelectedQuizId(newQuizId);
                  }}
                  className="py-2 px-[10px] rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-primary)] w-full max-w-[300px] text-[clamp(0.875rem,2vw,1rem)] focus:border-[var(--input-focus)] focus:ring-2 focus:ring-[var(--input-focus)]/20 transition-colors duration-200"
                >
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>{q.title}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="p-8 md:p-12 text-center text-[var(--text-secondary)] border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg mb-8 md:mb-12 transition-colors duration-300">
                <div className="text-[clamp(1rem,3vw,1.125rem)] font-semibold mb-2 text-[var(--text-primary)]">
                  No Quiz Sets Found
                </div>
                <div className="text-[clamp(0.875rem,2vw,0.875rem)]">
                  You haven't created any quiz sets yet. Create a quiz set first to view reports.
                </div>
              </div>
            )}

            {/* Only show report content if there are quiz sets */}
            {quizzes.length > 0 && (
              <>
                {/* Summary cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10 mb-12 md:mb-16">
                  <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                    <div className="text-[var(--text-muted)] text-[clamp(0.75rem,2vw,0.875rem)]">
                      Total Participants
                    </div>
                    <div className="text-[clamp(1.5rem,5vw,1.75rem)] font-bold text-[var(--text-primary)]">
                      {totalParticipants}
                    </div>
                  </div>
                  <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                    <div className="text-[var(--text-muted)] text-[clamp(0.75rem,2vw,0.875rem)]">
                      Average Score
                    </div>
                    <div className="text-[clamp(1.5rem,5vw,1.75rem)] font-bold text-[var(--text-primary)]">
                      {averageScore}
                    </div>
                  </div>
                  <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                    <div className="text-[var(--text-muted)] text-[clamp(0.75rem,2vw,0.875rem)]">
                      Highest Score
                    </div>
                    <div className="text-[clamp(1.5rem,5vw,1.75rem)] font-bold text-[var(--text-primary)]">
                      {highestScore}
                    </div>
                  </div>
                  <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                    <div className="text-[var(--text-muted)] text-[clamp(0.75rem,2vw,0.875rem)]">
                      Present vs Absent
                    </div>
                    <div className="text-[clamp(1.5rem,5vw,1.75rem)] font-bold text-[var(--text-primary)]">
                      {present}/{present + absent}
                    </div>
                  </div>
                </div>

                {/* Empty state or charts */}
                {(!loading && !error && totalParticipants === 0) ? (
                  <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-12 text-center text-[var(--text-secondary)] mb-12 md:mb-16 transition-colors duration-300">
                    No participants found for this quiz yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-10 mb-12 md:mb-16">
                    {/* Score Distribution Chart */}
                    <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                      <div className="font-semibold mb-2 text-[var(--text-primary)] text-[clamp(1rem,3vw,1.125rem)]">
                        Score Distribution
                      </div>
                      {submittedParticipants.length === 0 ? (
                        <div className="h-[150px] md:h-[200px] flex items-center justify-center text-[var(--text-secondary)] text-[clamp(0.875rem,2vw,0.875rem)] flex-col gap-4">
                          <div>No submitted participants to display</div>
                          <div className="text-[clamp(0.75rem,2vw,0.75rem)] text-[var(--text-muted)]">
                            Chart will appear when participants submit their answers
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="h-[150px] md:h-[200px] w-full flex items-end gap-2 overflow-hidden mb-6">
                            {distribution.bins.map((count, i) => {
                              const maxCount = Math.max(...distribution.bins, 1);
                              const height = Math.max(4, (count / maxCount) * 180);
                              return (
                                <div
                                  key={i}
                                  title={`${distribution.ranges[i].min}-${distribution.ranges[i].max}: ${count} participants`}
                                  className="flex-1 min-w-0 rounded transition-all duration-300 ease-in-out"
                                  style={{
                                    height: height,
                                    background: count > 0 ? "#6366f1" : "#e5e7eb"
                                  }}
                                />
                              );
                            })}
                          </div>
                          {/* Range labels */}
                          <div className="flex justify-between text-[clamp(0.625rem,2vw,0.75rem)] text-[var(--text-secondary)] mt-4 flex-wrap gap-2">
                            {distribution.ranges.map((range, i) => (
                              <div key={i} className="text-center flex-1 min-w-[60px]">
                                <div className="font-semibold text-[var(--text-primary)]">{range.count}</div>
                                <div className="text-[clamp(0.625rem,1.5vw,0.625rem)] mt-[2px]">
                                  {range.min}-{range.max}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Pie chart */}
                    <div className="border border-[var(--card-border)] bg-[var(--card-bg)] rounded-lg md:rounded-xl p-8 md:p-10 shadow-[0_4px_12px_var(--shadow-light)] transition-colors duration-300">
                      <div className="font-semibold mb-2 text-[var(--text-primary)] text-[clamp(1rem,3vw,1.125rem)]">
                        Participation Breakdown
                      </div>
                      <div className="h-[200px] md:h-[240px] w-full flex items-center justify-center overflow-hidden relative flex-col sm:flex-row gap-8">
                        {/* Simple CSS "pie" ring approximation */}
                        <div
                          className="w-[30%] max-w-[160px] sm:max-w-[180px] md:max-w-[220px] aspect-square rounded-full flex-shrink-0"
                          style={{
                            background: `conic-gradient(#10b981 0 ${totalParticipants === 0 ? 0 : Math.round((present / totalParticipants) * 360)}deg, #ef4444 0 360deg)`
                          }}
                        />
                        {/* Labels */}
                        <div className="flex flex-col gap-4 text-[clamp(0.875rem,2vw,0.875rem)] font-semibold relative sm:absolute sm:right-5 sm:top-1/2 sm:-translate-y-1/2">
                          <div className="text-[#10b981]">Present: {present}</div>
                          <div className="text-[#ef4444]">Absent: {absent}</div>
                          <div className="text-[var(--text-muted)] text-[clamp(0.75rem,2vw,0.75rem)]">
                            {totalParticipants > 0
                              ? `${Math.round((present / totalParticipants) * 100)}% / ${Math.round((absent / totalParticipants) * 100)}%`
                              : "0% / 0%"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Leaderboard table */}
                <div className="border border-[#e5e7eb] rounded-lg md:rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse min-w-[500px]">
                      <thead>
                        <tr className="bg-[var(--table-header)] text-left">
                          <th className="p-3 border-b border-[var(--table-border)] font-bold text-[var(--text-primary)] text-[clamp(0.875rem,2vw,0.875rem)]">
                            Username
                          </th>
                          <th className="p-3 border-b border-[var(--table-border)] font-bold text-[var(--text-primary)] text-[clamp(0.875rem,2vw,0.875rem)]">
                            Score
                          </th>
                          <th className="p-3 border-b border-[var(--table-border)] font-bold text-[var(--text-primary)] text-[clamp(0.875rem,2vw,0.875rem)]">
                            Time Taken
                          </th>
                          <th className="p-3 border-b border-[var(--table-border)] font-bold text-[var(--text-primary)] text-[clamp(0.875rem,2vw,0.875rem)]">
                            Rank
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboard.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="p-6 text-center text-[var(--text-secondary)] text-[clamp(0.875rem,2vw,0.875rem)]">
                              No participants yet
                            </td>
                          </tr>
                        ) : (
                          leaderboard.map((row, index) => (
                            <tr
                              key={`${row.rank}-${index}`}
                              className={row.submitted ? "bg-[var(--card-bg)]" : "bg-[#fef3c7]"}
                            >
                              <td className="p-3 border-b border-[var(--table-border)] text-[clamp(0.875rem,2vw,0.875rem)] text-[var(--text-primary)] break-words">
                                {row.username}
                              </td>
                              <td className="p-3 border-b border-[var(--table-border)] text-[clamp(0.875rem,2vw,0.875rem)] text-[var(--text-primary)]">
                                {row.score}
                              </td>
                              <td className="p-3 border-b border-[var(--table-border)] text-[clamp(0.875rem,2vw,0.875rem)] text-[var(--text-primary)]">
                                {row.time}
                              </td>
                              <td className={`p-3 border-b border-[var(--table-border)] text-[clamp(0.875rem,2vw,0.875rem)] ${row.rank !== "N/A" ? "font-semibold text-[var(--text-primary)]" : "font-normal text-[var(--text-secondary)]"}`}>
                                {row.rank}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {loading && (
                  <div className="mt-6 text-[var(--text-secondary)] text-[clamp(0.875rem,2vw,0.875rem)] text-center">
                    Loading report...
                  </div>
                )}
                {error && (
                  <div className="mt-6 text-[#ef4444] text-[clamp(0.875rem,2vw,0.875rem)] text-center p-8 bg-[#fef2f2] rounded-lg border border-[#fecaca] transition-colors duration-300">
                    {error}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import logo from "../assets/VDlogo.png";
import AdminSidebar from "../components/AdminSidebar";
import { useAdminUI } from "../context/AdminUIContext";
import { useProfile } from "../context/ProfileContext";

// Added missing MUI imports and icon used in JSX
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

export default function AdminPanel() {
  const ui = useAdminUI();
  const profile = useProfile();
  const adminName = useMemo(() => {
    const n = localStorage.getItem("adminName") || localStorage.getItem("username") || "Admin";
    return typeof n === "string" && n.trim().length > 0 ? n.trim() : "Admin";
  }, []);

  // Add these to your component state
  const [users, setUsers] = useState([]); // Your users data
  const [currentPage, setCurrentPage] = useState(1);
  const [usersPerPage] = useState(5); // Adjust as needed

  // Calculate current users to display
  const currentUsers = users.slice(
    (currentPage - 1) * usersPerPage,
    currentPage * usersPerPage
  );

  // Add these to your component state for leaderboard pagination
  const [leaderboardCurrentPage, setLeaderboardCurrentPage] = useState(1);
  const [leaderboardPerPage] = useState(5); // Adjust as needed

  // Calculate current leaderboard entries to display

  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  // Dashboard state
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState("");
  const [participants, setParticipants] = useState([]);
  const [totalJoined, setTotalJoined] = useState(0);
  const [presentCount, setPresentCount] = useState(0);
  const [absentCount, setAbsentCount] = useState(0);
  const sessionsEndedRef = useRef(false); // Track if sessions have ended (using ref to avoid re-renders)

  // Helper: format seconds to MM:SS
  function formatTime(seconds) {
    const s = Math.max(0, Number(seconds || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  // Helper: get bar color by percentage
  function getBarColor(percent) {
    // percent is 0..100
    if (percent >= 80) return "#16a34a"; // green-600
    if (percent >= 60) return "#2563eb"; // blue-600
    if (percent >= 40) return "#f97316"; // orange-500
    if (percent >= 20) return "#ef4444"; // red-500
    return "#6b7280"; // gray-500
  }

  // Computed values
  const totalParticipants = totalJoined;
  const submittedParticipants = participants.filter(p => p.submitted);
  const highestScore = submittedParticipants.reduce((m, p) => Math.max(m, Number(p.score || 0)), 0);
  const averageScore = submittedParticipants.length === 0 ? 0 : Math.round((submittedParticipants.reduce((s, p) => s + Number(p.score || 0), 0) / submittedParticipants.length) * 10) / 10;

  // Debug logging
  useEffect(() => {
    console.log('Participants state updated:', participants);
    console.log('Submitted participants:', submittedParticipants);
    console.log('Total participants:', totalParticipants);
    console.log('Highest score:', highestScore);
    console.log('Average score:', averageScore);
  }, [participants, submittedParticipants, totalParticipants, highestScore, averageScore]);

  const distribution = useMemo(() => {
    if (submittedParticipants.length === 0) {
      const ranges = [{ min: 0, max: 999, count: 0 }];
      const labels = ranges.map(r => `${r.min}-${r.max}`);
      return { bins: [0], ranges, labels };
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
    const ranges = bins.map((count, i) => ({ min: i * rangeSize, max: (i + 1) * rangeSize - 1, count }));
    const labels = ranges.map(r => `${r.min}-${r.max}`);
    return {
      bins,
      ranges,
      labels
    };
  }, [submittedParticipants]);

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

  // Calculate current leaderboard entries to display (moved below leaderboard declaration)
  const currentLeaderboard = leaderboard.slice(
    (leaderboardCurrentPage - 1) * leaderboardPerPage,
    leaderboardCurrentPage * leaderboardPerPage
  );

  useEffect(() => {
    const fetchQuizSets = async () => {
      if (!token) {
        navigate("/admin-login");
        return;
      }

      try {
        const response = await axios.get(apiUrl("api/quizsets/"), {
          headers: { Authorization: `Token ${token}` },
        });
        const list = Array.isArray(response.data) ? response.data : [];
        setQuizzes(list);
        if (list.length > 0) setSelectedQuizId(list[0].id);
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.removeItem("authToken");
          navigate("/admin-login");
        }
      }
    };

    fetchQuizSets();
  }, [navigate, token]);

  useEffect(() => {
    if (!selectedQuizId || !token) return;
    
    // Reset sessionsEnded when quiz selection changes
    sessionsEndedRef.current = false;
    
    const checkActiveSession = async () => {
      try {
        const activeRes = await axios.get(apiUrl("api/active_session/"), {
          headers: { Authorization: `Token ${token}` }
        });
        // Check if there's an active session
        // Response format: {active: false} if no session, or session object with code and finished fields if active
        if (activeRes.data && activeRes.data.active === false) {
          return false;
        }
        // If response has a code, it means there's an active session
        return activeRes.data && activeRes.data.code && activeRes.data.finished === false;
      } catch (e) {
        // If error or no active session, assume sessions ended
        return false;
      }
    };
    
    const loadReport = async (showLoading = false) => {
      if (showLoading) {
        setLoadingReport(true);
      }
      setReportError("");
      try {
        const url = apiUrl(`api/reports/${selectedQuizId}/`);
        const res = await axios.get(url, { headers: { Authorization: `Token ${token}` } });
        const data = res.data || {};
        console.log('Reports data received:', data);
        console.log('Participants count:', data.participants?.length || 0);
        setTotalJoined(Number(data.total_joined || 0));
        setPresentCount(Number(data.present_count || 0));
        setAbsentCount(Number(data.absent_count || 0));
        const participantsList = Array.isArray(data.participants) ? data.participants : [];
        console.log('Setting participants:', participantsList);
        setParticipants(participantsList);
      } catch (e) {
        console.error('Error loading report:', e);
        setReportError(e.response?.data?.detail || e.message || "Failed to load report");
      } finally {
        if (showLoading) {
          setLoadingReport(false);
        }
      }
    };
    
    // Load immediately with loading indicator
    loadReport(true);
    
    // Poll every 5 seconds to refresh data during active quiz sessions
    const pollInterval = setInterval(async () => {
      // Check if sessions have ended (using ref to avoid dependency issues)
      if (sessionsEndedRef.current) {
        clearInterval(pollInterval);
        return;
      }
      
      // Check if there's still an active session
      const hasActiveSession = await checkActiveSession();
      if (!hasActiveSession && !sessionsEndedRef.current) {
        // Sessions have ended - make one final fetch and stop polling
        sessionsEndedRef.current = true;
        await loadReport(false);
        clearInterval(pollInterval);
        return;
      }
      
      // Continue polling if session is still active
      if (hasActiveSession) {
        await loadReport(false);
      }
    }, 5000);
    
    return () => clearInterval(pollInterval);
  }, [selectedQuizId, token]);

  return (
    <div className="bg-[var(--admin-bg)] min-h-screen">
      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-screen z-50">
        <AdminSidebar />
      </div>

      {/* Main Content */}
      <div className="ml-0 md:ml-72 p-4 md:p-6 pb-20">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-4">
            <img src={logo} alt="Logo" className="w-20 h-20 " />
            <h1 className="text-4xl font-black text-[#302d2b]">Quiz Master</h1>
          </div>
        </div>

        {/* Dashboard Grid */}
        <div>
          {/* Main Content - 3 columns */}
          <div className="space-y-6">
            {/* Analytics Row */}
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-white row-span-2 rounded-lg shadow-md p-10">
              {/* Quiz Selector */}
                {quizzes.length > 0 && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Quiz</label>
                    <select
                      value={selectedQuizId || ""}
                      onChange={(e) => setSelectedQuizId(e.target.value)}
                      className="w-full px-2 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {quizzes.map(q => (
                        <option key={q.id} value={q.id}>{q.title}</option>
                      ))}
                    </select>
                  </div>
                )}
                  <div className="mt-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                      <div className="border border-gray-200 rounded-lg p-2">
                        <p className="text-xs text-gray-500 mb-1">Quizzes</p>
                        <p className="text-2xl font-bold">{quizzes.length}</p>
                      </div>
                      <div className="border border-gray-200 rounded-lg p-2">
                        <p className="text-xs text-gray-500 mb-1">Total Participants</p>
                        <p className="text-2xl font-bold">{totalParticipants}</p>
                      </div>
                      <div className="border border-gray-200 rounded-lg p-2">
                        <p className="text-xs text-gray-500 mb-1">Average Score</p>
                        <p className="text-2xl font-bold">{averageScore}</p>
                      </div>
                      <div className="border border-gray-200 rounded-lg p-2">
                        <p className="text-xs text-gray-500 mb-1">Highest Score</p>
                        <p className="text-2xl font-bold">{highestScore}</p>
                      </div>
                      <div className="border border-gray-200 rounded-lg p-2">
                        <p className="text-xs text-gray-500 mb-1">Attended/Total</p>
                        <p className="text-2xl font-bold">{presentCount}/{totalParticipants}</p>
                      </div>
                    </div>
                    </div>

                    {/* Quiz Selector & Summary */}
                    <div className="w-fit ">

                      <div className="flex items-center justify-between mb-3 ">
                        <Typography variant="h6">Score Distribution</Typography>
                        <Tooltip title={
                          <div>
                            <Typography variant="body2">
                              <strong>How it works:</strong>
                            </Typography>
                            <Typography variant="body2">
                              • Scores are grouped into ranges automatically
                            </Typography>
                            <Typography variant="body2">
                              • Bar height shows number of participants in each range
                            </Typography>
                            <Typography variant="body2">
                              • Colors indicate performance levels
                            </Typography>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                              Green: Top 20% | Blue: 20-40% | Orange: 40-60% | Red: 60-80% | Gray: Bottom 20%
                            </Typography>
                          </div>
                        }>
                          <IconButton size="small">
                            <HelpOutlineIcon />
                          </IconButton>
                        </Tooltip>
                      </div>

                      {submittedParticipants.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-gray-500">
                          <Typography variant="body1">No score data available</Typography>
                        </div>
                      ) : (
                        <>
                          <div className="h-48 flex items-end gap-5 pb-1">
                            {distribution.bins.map((count, i) => {
                              const maxCount = Math.max(...distribution.bins, 1);
                              const height = Math.max(5, (count / maxCount) * 100);
                              const percentage = (count / submittedParticipants.length) * 100;
                              const barColor = getBarColor(percentage);

                              return (
                                <div
                                  key={i}
                                  className="flex-1 flex flex-col items-center justify-end h-48 transition-all duration-300"
                                >
                                  {/* Bar */}
                                  <Tooltip title={`${distribution.ranges[i].min}-${distribution.ranges[i].max}: ${count} participants (${percentage.toFixed(1)}%)`}>
                                    <div
                                      className="w-full rounded-t hover:opacity-80 cursor-help transition-opacity"
                                      style={{
                                        backgroundColor: barColor,
                                        height: `${height}%`,
                                        minHeight: '20px'
                                      }}
                                    />
                                  </Tooltip>

                                  {/* Count label */}
                                  <Typography
                                    variant="caption"
                                    className="mt-1 font-semibold"
                                    sx={{ fontSize: '0.7rem' }}
                                  >
                                    {count}
                                  </Typography>

                                  {/* Score range label */}
                                  <Typography
                                    variant="caption"
                                    className="text-center mt-1"
                                    sx={{
                                      fontSize: '0.65rem',
                                      writingMode: distribution.bins.length > 8 ? 'vertical-rl' : 'horizontal',
                                      textOrientation: 'mixed',
                                      transform: distribution.bins.length > 8 ? 'rotate(180deg)' : 'none'
                                    }}
                                  >
                                    {distribution.labels[i]}
                                  </Typography>
                                </div>
                              );
                            })}
                          </div>

                          {/* Chart Legend */}
                          <div className="mt-4 pt-3 border-t border-gray-200">
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                              Distribution Summary:
                            </Typography>
                            <div className="flex flex-wrap gap-4 text-xs">
                              <div className="flex items-center gap-1">
                                <div className="w-3 h-3 rounded-sm bg-green-500"></div>
                                <span>Top Performers: {distribution.ranges.filter((_, i) => (distribution.bins[i] / submittedParticipants.length) * 100 >= 80).reduce((sum, range) => sum + range.count, 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-3 h-3 rounded-sm bg-blue-500"></div>
                                <span>Good: {distribution.ranges.filter((_, i) => (distribution.bins[i] / submittedParticipants.length) * 100 >= 60 && (distribution.bins[i] / submittedParticipants.length) * 100 < 80).reduce((sum, range) => sum + range.count, 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-3 h-3 rounded-sm bg-orange-500"></div>
                                <span>Average: {distribution.ranges.filter((_, i) => (distribution.bins[i] / submittedParticipants.length) * 100 >= 40 && (distribution.bins[i] / submittedParticipants.length) * 100 < 60).reduce((sum, range) => sum + range.count, 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-3 h-3 rounded-sm bg-red-500"></div>
                                <span>Needs Improvement: {distribution.ranges.filter((_, i) => (distribution.bins[i] / submittedParticipants.length) * 100 >= 20 && (distribution.bins[i] / submittedParticipants.length) * 100 < 40).reduce((sum, range) => sum + range.count, 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-3 h-3 rounded-sm bg-gray-500"></div>
                                <span>Low: {distribution.ranges.filter((_, i) => (distribution.bins[i] / submittedParticipants.length) * 100 < 20).reduce((sum, range) => sum + range.count, 0)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Statistics */}
                          <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
                            <div>
                              <Typography variant="caption" color="text.secondary">
                                Total Participants with Scores:
                              </Typography>
                              <Typography variant="body2" fontWeight="bold">
                                {submittedParticipants.length}
                              </Typography>
                            </div>
                            <div>
                              <Typography variant="caption" color="text.secondary">
                                Score Range:
                              </Typography>
                              <Typography variant="body2" fontWeight="bold">
                                0 - {highestScore}
                              </Typography>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                </div>
                    
                {/* Sidebar - 1 column */}
                <div className="space-y-6">
                  {/* Recent Quizzes */}
                  <div className="bg-white rounded-lg shadow-md">
                    <div className="p-6">
                      <h3 className="text-lg font-semibold mb-4">Recent Quiz Sets</h3>
                      <div className="space-y-2">
                        {quizzes.slice(0, 4).map((q) => (
                          <div key={q.id} className="flex items-center justify-between p-2 border rounded-lg hover:bg-gray-50">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <svg className="w-5 h-5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <p className="text-sm truncate max-w-[180px]">{q.title}</p>
                            </div>
                            <button
                              onClick={() => setSelectedQuizId(q.id)}
                              className="p-1 hover:bg-gray-100 rounded-full flex-shrink-0"
                            >
                              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>


                {/* Leaderboard & Users Row */}
                <div>
                  {/* Leaderboard with Pagination */}
                  <div className="bg-white rounded-lg shadow-md">
                    <div className="p-6">
                      <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-semibold">Leaderboard</h3>
                        <div className="text-sm text-gray-500">
                          Showing {((leaderboardCurrentPage - 1) * leaderboardPerPage) + 1} to {Math.min(leaderboardCurrentPage * leaderboardPerPage, leaderboard.length)} of {leaderboard.length} participants
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse bg-white">
                          <thead>
                            <tr className="bg-gray-50">
                              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Rank</th>
                              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Username</th>
                              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">Score</th>
                              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentLeaderboard.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-8 text-center text-gray-500">No participants yet</td>
                              </tr>
                            ) : (
                              currentLeaderboard.map((row, index) => (
                                <tr key={index} className={`border-t ${row.submitted ? '' : 'bg-amber-50'}`}>
                                  <td className="px-4 py-3 text-sm font-medium">#{row.rank}</td>
                                  <td className="px-4 py-3 text-sm">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center text-xs font-medium">
                                        {row.username?.charAt(0)?.toUpperCase() || 'U'}
                                      </div>
                                      {row.username}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-sm text-right">{row.score}</td>
                                  <td className="px-4 py-3 text-sm text-right">{row.time}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Leaderboard Pagination */}
                      {leaderboard.length > leaderboardPerPage && (
                        <div className="flex items-center justify-between border-t pt-4 mt-4">
                          <div className="text-sm text-gray-500">
                            Page {leaderboardCurrentPage} of {Math.ceil(leaderboard.length / leaderboardPerPage)}
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => setLeaderboardCurrentPage(prev => Math.max(prev - 1, 1))}
                              disabled={leaderboardCurrentPage === 1}
                              className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Previous
                            </button>
                            {Array.from({ length: Math.ceil(leaderboard.length / leaderboardPerPage) }, (_, i) => i + 1)
                              .filter(page =>
                                page === 1 ||
                                page === Math.ceil(leaderboard.length / leaderboardPerPage) ||
                                Math.abs(page - leaderboardCurrentPage) <= 1
                              )
                              .map((page, index, array) => (
                                <div key={page} className="flex items-center">
                                  {index > 0 && array[index - 1] !== page - 1 && (
                                    <span className="px-2 text-gray-500">...</span>
                                  )}
                                  <button
                                    onClick={() => setLeaderboardCurrentPage(page)}
                                    className={`px-3 py-1 border rounded-lg text-sm ${
                                      leaderboardCurrentPage === page
                                        ? 'bg-blue-500 text-white border-blue-500'
                                        : 'border-gray-300 hover:bg-gray-50'
                                    }`}
                                  >
                                    {page}
                                  </button>
                                </div>
                              ))
                            }
                            <button
                              onClick={() => setLeaderboardCurrentPage(prev => Math.min(prev + 1, Math.ceil(leaderboard.length / leaderboardPerPage)))}
                              disabled={leaderboardCurrentPage === Math.ceil(leaderboard.length / leaderboardPerPage)}
                              className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

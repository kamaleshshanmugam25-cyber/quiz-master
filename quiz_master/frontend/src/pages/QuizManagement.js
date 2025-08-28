import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export default function QuizManagement() {
  const navigate = useNavigate();
  const [savedSets, setSavedSets] = useState([]);
  const [selectedSets, setSelectedSets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  useEffect(() => {
    const load = async () => {
      try {
        const [quizSetsResponse, activeSessionResponse] = await Promise.all([
          axios.get("http://localhost:8000/api/quizsets/", {
            headers: { Authorization: `Token ${token}` },
          }),
          axios.get("http://localhost:8000/api/active_session/", {
            headers: { Authorization: `Token ${token}` },
          })
        ]);
        
        setSavedSets(quizSetsResponse.data || []);
        
        if (activeSessionResponse.data && !activeSessionResponse.data.active) {
          setActiveSession(activeSessionResponse.data);
        }
      } catch (e) {
        console.error(e);
        if (e.response?.status === 401 || e.response?.status === 403) navigate("/admin-login");
      }
    };
    load();
  }, [token, navigate]);

  const addToStart = (quizSet) => {
    if (selectedSets.find((s) => s.id === quizSet.id)) return;
    setSelectedSets((prev) => [...prev, quizSet]);
  };

  const removeFromStart = (id) => setSelectedSets((prev) => prev.filter((s) => s.id !== id));

  const createSession = async () => {
    if (selectedSets.length === 0) {
      alert("Please add at least one quiz set before creating a session");
      return;
    }

    setLoading(true);
    try {
      const quizSetIds = selectedSets.map(set => set.id);
      const r = await axios.post(
        "http://localhost:8000/api/create_session/",
        { quiz_set_ids: quizSetIds },
        { headers: { Authorization: `Token ${token}` } }
      );
      const code = r.data.code;
      navigate(`/admin/active/${code}`);
    } catch (e) {
      console.error(e);
      if (e.response?.status === 409 && e.response?.data?.code) {
        // Active session already exists
        const existingCode = e.response.data.code;
        const shouldNavigate = window.confirm(
          `You already have an active session (${existingCode}). Would you like to go to that session instead?`
        );
        if (shouldNavigate) {
          navigate(`/admin/active/${existingCode}`);
        }
      } else if (e.response?.data?.error) {
        alert(e.response.data.error);
      } else {
        alert("Failed to create session");
      }
    } finally {
      setLoading(false);
    }
  };

  const goToActiveSession = () => {
    if (activeSession) {
      navigate(`/admin/active/${activeSession.code}`);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20
    }}>
      <div style={{
        maxWidth: 1200,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 12,
        padding: 24,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
      }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
          borderBottom: "2px solid #f0f0f0",
          paddingBottom: 16
        }}>
          <h1 style={{ margin: 0, color: "#333" }}>Quiz Management</h1>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={() => navigate("/admin")}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "2px solid #6a11cb",
                background: "#fff",
                color: "#6a11cb",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Back to Admin
            </button>
            <button
              onClick={createSession}
              disabled={selectedSets.length === 0 || loading}
              style={{
                padding: "10px 20px",
                borderRadius: 8,
                border: "none",
                background: selectedSets.length === 0 || loading ? "#ccc" : "#4caf50",
                color: "#fff",
                fontWeight: 600,
                cursor: selectedSets.length === 0 || loading ? "not-allowed" : "pointer"
              }}
            >
              {loading ? "Creating..." : "Session Creation"}
            </button>
          </div>
        </div>

        {activeSession && (
          <div style={{
            background: "#fff3cd",
            border: "1px solid #ffeaa7",
            borderRadius: 8,
            padding: 16,
            marginBottom: 24,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}>
            <div>
              <h3 style={{ margin: "0 0 4px 0", color: "#856404" }}>
                Active Session Found
              </h3>
              <p style={{ margin: 0, color: "#856404" }}>
                You have an active session: <strong>{activeSession.code}</strong>
              </p>
            </div>
            <button
              onClick={goToActiveSession}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                border: "none",
                background: "#ffc107",
                color: "#000",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Go to Session
            </button>
          </div>
        )}

        <div style={{ marginBottom: 24 }}>
          <h2 style={{ color: "#333", marginBottom: 16 }}>Saved Quiz Sets</h2>
          {savedSets.length === 0 && (
            <div style={{
              textAlign: "center",
              padding: 40,
              color: "#666",
              fontSize: 16
            }}>
              No saved quiz sets found. Create quiz sets in the Admin Panel first.
            </div>
          )}
          <div style={{ display: "grid", gap: 16 }}>
            {savedSets.map((quizSet) => {
              const isSelected = selectedSets.find((s) => s.id === quizSet.id);
              return (
                <div
                  key={quizSet.id}
                  style={{
                    border: "2px solid #e0e0e0",
                    borderRadius: 12,
                    padding: 20,
                    background: isSelected ? "#f8f9ff" : "#fff",
                    transition: "all 0.2s ease"
                  }}
                >
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                  }}>
                    <div style={{ flex: 1 }}>
                      <h3 style={{
                        margin: "0 0 8px 0",
                        color: "#333",
                        fontSize: 18
                      }}>
                        {quizSet.title}
                      </h3>
                      <p style={{
                        margin: 0,
                        color: "#666",
                        fontSize: 14
                      }}>
                        {quizSet.questions?.length || 0} questions
                      </p>
                    </div>
                    <button
                      onClick={() => isSelected ? removeFromStart(quizSet.id) : addToStart(quizSet)}
                      style={{
                        padding: "10px 20px",
                        borderRadius: 8,
                        border: "none",
                        background: isSelected ? "#ff4757" : "#6a11cb",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: "pointer",
                        minWidth: 100
                      }}
                    >
                      {isSelected ? "Added" : "Add to Start"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {selectedSets.length > 0 && (
          <div style={{
            borderTop: "2px solid #f0f0f0",
            paddingTop: 24
          }}>
            <h2 style={{ color: "#333", marginBottom: 16 }}>
              Selected Quiz Sets ({selectedSets.length})
            </h2>
            <div style={{ display: "grid", gap: 12 }}>
              {selectedSets.map((quizSet, index) => (
                <div
                  key={quizSet.id}
                  style={{
                    border: "2px solid #4caf50",
                    borderRadius: 8,
                    padding: 16,
                    background: "#f1f8e9",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                  }}
                >
                  <div>
                    <span style={{
                      background: "#4caf50",
                      color: "#fff",
                      padding: "4px 8px",
                      borderRadius: 4,
                      fontSize: 12,
                      fontWeight: 600,
                      marginRight: 12
                    }}>
                      {index + 1}
                    </span>
                    <span style={{ fontWeight: 600, color: "#333" }}>
                      {quizSet.title}
                    </span>
                  </div>
                  <button
                    onClick={() => removeFromStart(quizSet.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: "none",
                      background: "#ff4757",
                      color: "#fff",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontSize: 12
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

export default function ResultPage() {
  const { sessionCode } = useParams();
  const navigate = useNavigate();
  const [participants, setParticipants] = useState([]);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadResults = async () => {
      try {
        const [sessionResponse, participantsResponse] = await Promise.all([
          axios.get(`http://localhost:8000/api/session/${sessionCode}/`),
          axios.get(`http://localhost:8000/api/session/${sessionCode}/participants/`)
        ]);
        
        setSession(sessionResponse.data);
        setParticipants(participantsResponse.data);
      } catch (error) {
        console.error("Failed to load results:", error);
        alert("Failed to load results");
      } finally {
        setLoading(false);
      }
    };

    loadResults();
  }, [sessionCode]);

  if (loading) {
  return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)"
      }}>
        <div style={{
          background: "#fff",
          padding: 40,
          borderRadius: 12,
          textAlign: "center"
        }}>
          <h2>Loading Results...</h2>
              </div>
            </div>
          );
  }

  // Sort participants by score (highest first)
  const sortedParticipants = [...participants].sort((a, b) => b.score - a.score);

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20
    }}>
      <div style={{
        maxWidth: 800,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 12,
        padding: 32,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)"
      }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <h1 style={{ margin: "0 0 8px 0", color: "#333" }}>Final Results</h1>
          <p style={{ margin: "0 0 16px 0", color: "#666" }}>
            Session ID: <strong>{sessionCode}</strong>
          </p>
          {session?.finished && (
            <p style={{ margin: 0, color: "#666" }}>
              Quiz session completed
            </p>
          )}
        </div>

        <div style={{
          border: "2px solid #e0e0e0",
          borderRadius: 12,
          padding: 24,
          marginBottom: 24
        }}>
          <h2 style={{ margin: "0 0 20px 0", color: "#333" }}>
            Final Rankings
          </h2>
          
          {sortedParticipants.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: 40,
              color: "#666",
              fontSize: 16
            }}>
              No participants found
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {sortedParticipants.map((participant, index) => (
                <div
                  key={participant.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "16px 20px",
                    borderRadius: 8,
                    background: index === 0 ? "#fff3cd" : "#f8f9ff",
                    border: index === 0 ? "2px solid #ffc107" : "1px solid #e0e0e0"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div style={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      background: index === 0 ? "#ffc107" : "#6a11cb",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 600,
                      fontSize: 18
                    }}>
                      {index + 1}
                    </div>
                    <div>
                      <div style={{
                        fontWeight: 600,
                        color: "#333",
                        fontSize: 18
                      }}>
                        {participant.username}
                      </div>
                      <div style={{
                        color: "#666",
                        fontSize: 14
                      }}>
                        Joined: {new Date(participant.joined_at).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{
                      fontWeight: 700,
                      color: "#333",
                      fontSize: 24
                    }}>
                      {participant.score} pts
                    </div>
                    <div style={{
                      color: "#666",
                      fontSize: 12
                    }}>
                      Avg response: {participant.total_response_time > 0 ? 
                        Math.round(participant.total_response_time / 1000) + 's' : 'N/A'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {session?.quiz_sets && session.quiz_sets.length > 0 && (
          <div style={{
            border: "2px solid #e0e0e0",
            borderRadius: 12,
            padding: 24,
            marginBottom: 24
          }}>
            <h3 style={{ margin: "0 0 16px 0", color: "#333" }}>
              Quiz Sets Completed
            </h3>
            <div style={{ display: "grid", gap: 8 }}>
              {session.quiz_sets.map((sessionQuizSet, index) => (
                <div
                  key={sessionQuizSet.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "12px 16px",
                    borderRadius: 8,
                    background: sessionQuizSet.completed ? "#f1f8e9" : "#f8f9fa",
                    border: sessionQuizSet.completed ? "1px solid #4caf50" : "1px solid #e0e0e0"
                  }}
                >
                  <span style={{ fontWeight: 600, color: "#333" }}>
                    {index + 1}. {sessionQuizSet.quiz_set.title}
                  </span>
                  <span style={{
                    color: sessionQuizSet.completed ? "#4caf50" : "#666",
                    fontWeight: 600
                  }}>
                    {sessionQuizSet.completed ? "Completed" : "completed"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ textAlign: "center" }}>
          <button
            onClick={() => navigate("/admin")}
            style={{
              padding: "12px 24px",
              borderRadius: 8,
              border: "2px solid #6a11cb",
              background: "#fff",
              color: "#6a11cb",
              fontWeight: 600,
              cursor: "pointer",
              fontSize: 16,
              marginRight: 12
            }}
          >
            Back to Home
          </button>
          {session?.host && (
            <button
              onClick={() => navigate("/admin/quiz-management")}
              style={{
                padding: "12px 24px",
                borderRadius: 8,
                border: "none",
                background: "#6a11cb",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
                fontSize: 16
              }}
            >
              Manage Quizzes
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { Button, IconButton } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";


export default function QuizManagement() {
  const [isHovered, setIsHovered] = useState(false);
  const navigate = useNavigate();
  const [savedSets, setSavedSets] = useState([]);
  const [selectedSets, setSelectedSets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [decorativeElements, setDecorativeElements] = useState([]);
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  useEffect(() => {
    const load = async () => {
      try {
        const quizSetsResponse = await axios.get("http://localhost:8000/api/quizsets/", {
          headers: { Authorization: `Token ${token}` },
        });
        setSavedSets(quizSetsResponse.data || []);
      } catch (e) {
        console.error(e);
        if (e.response?.status === 401 || e.response?.status === 403) navigate("/admin-login");
      }
    };
    load();
  }, [token, navigate]);

  // Generate decorative elements only once when component mounts
  useEffect(() => {
    const generateElements = () => {
      const elements = [];
      
      // Scattered Qs and As (35 elements)
      for (let i = 0; i < 35; i++) {
        elements.push({
          id: `scattered-${i}`,
          type: 'scattered',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 2
        });
      }
      
      // Smaller Qs and As (25 elements)
      for (let i = 0; i < 25; i++) {
        elements.push({
          id: `small-${i}`,
          type: 'small',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 3
        });
      }
      
      // Large accent Qs and As (15 elements)
      for (let i = 0; i < 15; i++) {
        elements.push({
          id: `large-${i}`,
          type: 'large',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 4
        });
      }
      
      // Extra large focal Qs and As (8 elements)
      for (let i = 0; i < 8; i++) {
        elements.push({
          id: `extra-${i}`,
          type: 'extra',
          top: Math.random() * 100,
          left: Math.random() * 100,
          letter: Math.random() > 0.5 ? "Q" : "A",
          animationDelay: Math.random() * 5
        });
      }
      
      setDecorativeElements(elements);
    };
    
    generateElements();
  }, []);

  const addToStart = (quizSet) => {
    if (selectedSets.find((s) => s.id === quizSet.id)) return;
    setSelectedSets((prev) => [...prev, quizSet]);
  };

  const removeFromStart = (id) => setSelectedSets((prev) => prev.filter((s) => s.id !== id));

  const deleteQuizSet = async (quizSetId) => {
    if (!window.confirm("Are you sure you want to delete this quiz set? This action cannot be undone.")) {
      return;
    }

    try {
      await axios.delete(`http://localhost:8000/api/quizsets/${quizSetId}/`, {
        headers: { Authorization: `Token ${token}` }
      });

      // Remove from saved sets and selected sets
      setSavedSets(prev => prev.filter(set => set.id !== quizSetId));
      setSelectedSets(prev => prev.filter(set => set.id !== quizSetId));
      
      alert("Quiz set deleted successfully!");
    } catch (error) {
      console.error("Failed to delete quiz set:", error);
      alert("Failed to delete quiz set");
    }
  };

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
       // Open synchronized audience tab with QR code & live join list
      const audienceUrl = `${window.location.origin}/audience/${code}`;
      window.open(audienceUrl, "_blank", "noopener,noreferrer");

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

  

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#6a11cb,#2575fc)",
      padding: 20,
      position: "relative",
      overflow: "hidden"
    }}>
      <AdminSidebar />
      <style>
        {`
          @keyframes float {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            33% { transform: translateY(-10px) rotate(1deg); }
            66% { transform: translateY(5px) rotate(-1deg); }
          }
        `}
      </style>
      {/* Decorative Background Elements */}
      {/* Decorative Qs and As - Using stored positions */}
      {decorativeElements.map((element) => {
        const getStyles = () => {
          switch (element.type) {
            case 'scattered':
              return {
                fontSize: "10px",
                color: "rgba(255,255,255,0.8)",
                animation: "float 4s ease-in-out infinite"
              };
            case 'small':
              return {
                fontSize: "8px",
                color: "rgba(255,255,255,0.6)",
                animation: "float 3s ease-in-out infinite"
              };
            case 'large':
              return {
                fontSize: "14px",
                color: "rgba(255,255,255,0.7)",
                animation: "float 5s ease-in-out infinite"
              };
            case 'extra':
              return {
                fontSize: "18px",
                color: "rgba(255,255,255,0.9)",
                animation: "float 6s ease-in-out infinite"
              };
            default:
              return {};
          }
        };
        
        return (
          <div
            key={element.id}
            style={{
              position: "absolute",
              top: `${element.top}vh`,
              left: `${element.left}vw`,
              fontSize: getStyles().fontSize,
              fontWeight: "bold",
              color: getStyles().color,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: getStyles().animation,
              animationDelay: `${element.animationDelay}s`,
              zIndex: 0,
              pointerEvents: "none"
            }}
          >
            {element.letter}
          </div>
        );
      })}
      <div style={{
        maxWidth: 1200,
        margin: "0 auto",
        background: "#fff",
        borderRadius: 12,
        padding: 24,
        boxShadow: "0 10px 30px rgba(0,0,0,0.15)",
        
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
    cursor: "pointer",
    transition: "all 0.3s ease",
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-2px)";
    e.currentTarget.style.boxShadow = "0 4px 10px rgba(106, 17, 203, 0.4)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "none";
  }}
  onMouseDown={(e) => {
    e.currentTarget.style.transform = "scale(0.95)";
  }}
  onMouseUp={(e) => {
    e.currentTarget.style.transform = "translateY(-2px)";
  }}
>
  Back to Admin
</button>

            <button
      className="button-hover"
      onClick={createSession}
      disabled={selectedSets.length === 0 || loading}
      style={{
        padding: "10px 20px",
        borderRadius: 8,
        border: "none",
        background: selectedSets.length === 0 || loading ? "#ccc" : "#4caf50",
        color: "#fff",
        fontWeight: 600,
        cursor: selectedSets.length === 0 || loading ? "not-allowed" : "pointer",
        transition: "all 0.3s ease",
        transform: isHovered ? "translateY(-2px)" : "none",
        boxShadow: isHovered
          ? "0 4px 10px rgba(0, 0, 0, 0.2)"
          : "none"
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={(e) => { if (!(selectedSets.length === 0 || loading)) { e.currentTarget.style.transform = "scale(0.95)"; } }}
      onMouseUp={(e) => { if (!(selectedSets.length === 0 || loading)) { e.currentTarget.style.transform = "translateY(-2px)"; } }}
    >
      {loading ? "Creating..." : "Session Creation"}
    </button>
          </div>
        </div>

        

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
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <IconButton
                        onClick={() => navigate(`/admin/quiz-set/${quizSet.id}/edit`)}
                        sx={{
                          color: "#6a11cb",
                          "&:hover": {
                            backgroundColor: "rgba(106, 17, 203, 0.1)"
                          }
                        }}
                        title="Edit Quiz Set"
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        onClick={() => deleteQuizSet(quizSet.id)}
                        sx={{
                          color: "#f44336",
                          "&:hover": {
                            backgroundColor: "rgba(244, 67, 54, 0.1)"
                          }
                        }}
                        title="Delete Quiz Set"
                      >
                        <DeleteIcon />
                      </IconButton>
                      <Button
                        sx={{
                          padding: "10px 20px",
                          borderRadius: "8px",
                          background: isSelected ? "#ff4757" : "#6a11cb",
                          color: "#fff",
                          fontWeight: 600,
                          cursor: "pointer",
                          minWidth: "100px",
                          transition: "all 0.3s ease",
                          "&:hover": {
                            background: isSelected ? "#e84141" : "#4a0fa8",
                            transform: "translateY(-2px)",
                            boxShadow: "0 4px 10px rgba(106, 17, 203, 0.4)"
                          }
                        }}
                        onClick={() => isSelected ? removeFromStart(quizSet.id) : addToStart(quizSet)}
                      >
                        {isSelected ? "Added" : "Add to Start"}
                      </Button>
                    </div>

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
    fontSize: 12,
    transition: "all 0.3s ease",
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-2px)";
    e.currentTarget.style.boxShadow = "0 4px 10px rgba(255, 71, 87, 0.4)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "none";
  }}
  onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
  onMouseUp={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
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



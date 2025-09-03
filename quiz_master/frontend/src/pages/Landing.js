import React from "react";
import { useNavigate } from "react-router-dom";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg,#6a11cb,#2575fc)",
        fontFamily: "'Montserrat', sans-serif",
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: 32,
          borderRadius: 16,
          boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
          textAlign: "center",
          width: 380,
        }}
      >
        {/* Heading */}
        <h1
          style={{
            marginTop: 0,
            marginBottom: 16,
            color: "#0c072c",
            fontSize: "2rem",
            fontWeight: 700,
            letterSpacing: "1px",
          }}
        >
          Quiz Master
        </h1>

        {/* Subtitle */}
        <p
          style={{
            marginTop: 0,
            marginBottom: 28,
            color: "#555",
            fontSize: "1rem",
          }}
        >
          Choose an option to continue
        </p>

        {/* Host Game Button */}
        <button
          onClick={() => navigate("/admin-login")}
          style={{
            width: "100%",
            padding: 14,
            marginBottom: 14,
            borderRadius: 10,
            border: "none",
            background: "linear-gradient(135deg,#6a11cb,#2575fc)",
            color: "#fff",
            fontWeight: 700,
            fontSize: "1rem",
            cursor: "pointer",
            transition: "0.3s",
          }}
          onMouseOver={(e) => (e.target.style.opacity = 0.9)}
          onMouseOut={(e) => (e.target.style.opacity = 1)}
        >
          Host Game
        </button>

        {/* Play Game Button */}
        <button
          onClick={() => navigate("/join")}
          style={{
            width: "100%",
            padding: 14,
            borderRadius: 10,
            border: "2px solid #6a11cb",
            background: "#fff",
            color: "#6a11cb",
            fontWeight: 700,
            fontSize: "1rem",
            cursor: "pointer",
            transition: "0.3s",
          }}
          onMouseOver={(e) => {
            e.target.style.background = "#f4f0ff";
          }}
          onMouseOut={(e) => {
            e.target.style.background = "#fff";
          }}
        >
          Play a Game
        </button>
      </div>
    </div>
  );
}

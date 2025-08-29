import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Box, TextField, Button, Typography, Paper } from "@mui/material";
import QuizIcon from "@mui/icons-material/Quiz";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  // ------------------- Login Staff Admin -------------------
  const loginAdmin = async () => {
    if (!email || !password) return alert("Enter email + password");
    try {
      const r = await axios.post("http://localhost:8000/api/admin-login/", { email, password });
      if (r.data.token) {
        localStorage.setItem("authToken", r.data.token);
        axios.defaults.headers.common['Authorization'] = `Token ${r.data.token}`;
        navigate("/admin"); // redirect to admin dashboard
      } else {
        alert("No token returned!");
      }
    } catch (err) {
      alert(err.response?.data?.error || "Server error");
    }
  };

  // ------------------- Register Staff Admin -------------------
  const registerAdmin = async () => {
    if (!email || !password) return alert("Enter email + password");
    try {
      const r = await axios.post("http://localhost:8000/api/admin-register/", { email, password });
      if (r.data.token) {
        localStorage.setItem("authToken", r.data.token);
        axios.defaults.headers.common['Authorization'] = `Token ${r.data.token}`;
        navigate("/admin"); // redirect to admin dashboard
      } else {
        alert("No token returned!");
      }
    } catch (err) {
      alert(err.response?.data?.error || "Server error");
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)",
      }}
    >
      <Paper
        elevation={12}
        sx={{
          padding: 6,
          borderRadius: 4,
          maxWidth: 400,
          width: "90%",
          textAlign: "center",
          backgroundColor: "#fff",
        }}
      >
        <QuizIcon sx={{ fontSize: 60, color: "#6a11cb", mb: 2 }} />
        <Typography variant="h4" sx={{ mb: 3, fontWeight: "bold", color: "#333" }}>
          Quiz Master
        </Typography>
        <Typography variant="subtitle1" sx={{ mb: 3, color: "#555" }}>
          Admin Login / Register
        </Typography>

        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              loginAdmin();
            }
          }}
          fullWidth
          sx={{ mb: 2 }}
        />
        <TextField
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              loginAdmin();
            }
          }}
          fullWidth
          sx={{ mb: 3 }}
        />

        <Button
          variant="contained"
          color="primary"
          onClick={loginAdmin}
          fullWidth
          sx={{
            paddingY: 1.5,
            fontWeight: "bold",
            fontSize: 16,
            textTransform: "none",
            mb: 2,
            background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)",
            "&:hover": { background: "linear-gradient(135deg, #2575fc 0%, #6a11cb 100%)" },
          }}
        >
          Login
        </Button>

        <Button
          variant="outlined"
          color="primary"
          onClick={registerAdmin}
          fullWidth
          sx={{
            paddingY: 1.5,
            fontWeight: "bold",
            fontSize: 16,
            textTransform: "none",
            borderColor: "#6a11cb",
            color: "#6a11cb",
            "&:hover": {
              backgroundColor: "#f3f3f3",
              borderColor: "#2575fc",
              color: "#2575fc",
            },
          }}
        >
          Register
        </Button>
      </Paper>
    </Box>
  );
}

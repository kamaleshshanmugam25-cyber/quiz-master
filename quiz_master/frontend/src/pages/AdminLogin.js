import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { apiUrl } from "../config";
import { 
  Box, 
  TextField, 
  Button, 
  Typography, 
  Paper, 
  CircularProgress,
  Alert,
  Snackbar
} from "@mui/material";
import logo from "../assets/logo.png";

export default function AdminLogin() {
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertSeverity, setAlertSeverity] = useState("success");
  const [showAlert, setShowAlert] = useState(false);
  
  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  
  // Register form state
  const [regUsername, setRegUsername] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  const navigate = useNavigate();

  const handleLogin = async () => {
    if (!username || !password) {
      setAlertMessage("Please enter email/username and password");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(apiUrl("api/admin-login/"), { 
        username, 
        password 
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data.token) {
        localStorage.setItem("authToken", response.data.token);
        axios.defaults.headers.common['Authorization'] = `Token ${response.data.token}`;
        navigate("/admin");
      } else {
        setAlertMessage("No token returned!");
        setAlertSeverity("error");
        setShowAlert(true);
      }
    } catch (error) {
      console.error("Login error:", error);
      if (error.response?.status === 400) {
        setAlertMessage("Invalid username or password");
      } else if (error.response?.status === 401) {
        setAlertMessage("Invalid username or password");
      } else if (error.response?.status === 500) {
        setAlertMessage("Server error during login. Please try again later.");
      } else {
        setAlertMessage(error.response?.data?.error || "Login failed. Please try again.");
      }
      setAlertSeverity("error");
      setShowAlert(true);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!regUsername || !email || !regPassword || !confirmPassword) {
      setAlertMessage("Please fill in all fields");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    if (regPassword !== confirmPassword) {
      setAlertMessage("Passwords do not match");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setAlertMessage("Please enter a valid email address");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    // Basic password validation
    if (regPassword.length < 8) {
      setAlertMessage("Password must be at least 8 characters long");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    // Basic username validation
    if (regUsername.length < 3) {
      setAlertMessage("Username must be at least 3 characters long");
      setAlertSeverity("error");
      setShowAlert(true);
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(apiUrl("api/admin-register/"), {
        username: regUsername,
        email, 
        password: regPassword 
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data.token) {
        // Registration successful, show success message and switch to login
        setAlertMessage("Registration successful! Please login with your credentials.");
        setAlertSeverity("success");
        setShowAlert(true);
        setIsLoginMode(true);
        setRegUsername("");
        setEmail("");
        setRegPassword("");
        setConfirmPassword("");
      } else {
        setAlertMessage("Registration failed. Please try again.");
        setAlertSeverity("error");
        setShowAlert(true);
      }
    } catch (error) {
      console.error("Registration error:", error);
      if (error.response?.status === 500) {
        setAlertMessage("Server error during registration. Please try again later.");
      } else if (error.response?.status === 400) {
        setAlertMessage(error.response?.data?.error || "Invalid registration data. Please check your inputs.");
      } else if (error.response?.status === 409) {
        setAlertMessage("Username or email already exists. Please use different credentials.");
      } else {
        setAlertMessage(error.response?.data?.error || "Registration failed. Please try again.");
      }
      setAlertSeverity("error");
      setShowAlert(true);
    } finally {
      setLoading(false);
    }
  };

  const switchToRegister = () => {
    setIsLoginMode(false);
    setUsername("");
    setPassword("");
  };

  const switchToLogin = () => {
    setIsLoginMode(true);
    setRegUsername("");
    setEmail("");
    setRegPassword("");
    setConfirmPassword("");
  };

  const handleCloseAlert = () => {
    setShowAlert(false);
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)",
        position: "relative",
      }}
    >
      {/* Top-left back arrow removed */}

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
        <div style={{
          width: "90px",
          height: "90px",
          borderRadius: "50%",
          overflow: "hidden",
          margin: "0 auto 20px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
        }}>
          <img src={logo} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        <Typography variant="h4" sx={{ mb: 3, fontWeight: "bold", color: "#333" }}>
          Quiz Master
        </Typography>
        <Typography variant="subtitle1" sx={{ mb: 3, color: "#555" }}>
          {isLoginMode ? "Admin Login" : "Admin Registration"}
        </Typography>

        {isLoginMode ? (
          // Login Form
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
            <TextField
              label="Email or Username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              fullWidth
              sx={{ mb: 2 }}
              disabled={loading}
              required
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              sx={{ mb: 3 }}
              disabled={loading}
              required
            />

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={loading}
              sx={{
                paddingY: 1.5,
                fontWeight: "bold",
                fontSize: 16,
                textTransform: "none",
                mb: 2,
                background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)",
                "&:hover": { 
                  background: "linear-gradient(135deg, #2575fc 0%, #6a11cb 100%)" 
                },
                "&:disabled": {
                  background: "#ccc"
                }
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                "Login"
              )}
            </Button>

            <Typography variant="body2" sx={{ color: "#666" }}>
              Don't have an account?{" "}
              <span
                onClick={switchToRegister}
                style={{
                  color: "#6a11cb",
                  cursor: "pointer",
                  fontWeight: 600,
                  textDecoration: "underline"
                }}
              >
                Register
              </span>
            </Typography>

            <button
          onClick={() => navigate("/")}
          style={{
            width: "100%",
            padding: "14px 24px",
            marginTop: 16,
            borderRadius: 16,
            border: "2px solid #8b5cf6",
            background: "#fff",
            color: "#8b5cf6",
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "'Inter', 'Poppins', sans-serif",
            fontSize: 16,
            transition: "all 0.3s ease",
            transform: "scale(1)"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.02)";
            e.currentTarget.style.background = "#8b5cf6";
            e.currentTarget.style.color = "#fff";
            e.currentTarget.style.boxShadow = "0 6px 20px rgba(139, 92, 246, 0.25)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.background = "#fff";
            e.currentTarget.style.color = "#8b5cf6";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          Back to Home
        </button>
          </Box>
        ) : (
          // Register Form
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleRegister(); }}>
            <TextField
    label="Username"
    type="text"
    value={regUsername}
    onChange={(e) => setRegUsername(e.target.value)}
    fullWidth
    sx={{ mb: 2 }}
    disabled={loading}
    required
  />
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              sx={{ mb: 2 }}
              disabled={loading}
              required
            />
            <TextField
              label="Password"
              type="password"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              fullWidth
              sx={{ mb: 2 }}
              disabled={loading}
              required
            />
            <TextField
              label="Confirm Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              fullWidth
              sx={{ mb: 3 }}
              disabled={loading}
              required
            />

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={loading}
              sx={{
                paddingY: 1.5,
                fontWeight: "bold",
                fontSize: 16,
                textTransform: "none",
                mb: 2,
                background: "linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)",
                "&:hover": { 
                  background: "linear-gradient(135deg, #2575fc 0%, #6a11cb 100%)" 
                },
                "&:disabled": {
                  background: "#ccc"
                }
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                "Register"
              )}
            </Button>

            <Typography variant="body2" sx={{ color: "#666" }}>
              Already have an account?{" "}
              <span
                onClick={switchToLogin}
                style={{
                  color: "#6a11cb",
                  cursor: "pointer",
                  fontWeight: 600,
                  textDecoration: "underline"
                }}
              >
                Login
              </span>
            </Typography>
          </Box>
        )}
      </Paper>

      <Snackbar
        open={showAlert}
        autoHideDuration={6000}
        onClose={handleCloseAlert}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert 
          onClose={handleCloseAlert} 
          severity={alertSeverity} 
          sx={{ width: '100%' }}
        >
          {alertMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
}
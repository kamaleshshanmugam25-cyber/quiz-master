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
        try { localStorage.setItem("adminUsername", String(username || "").trim()); } catch {}
        axios.defaults.headers.common['Authorization'] = `Token ${response.data.token}`;
        navigate("/admin");
      } else {
        setAlertMessage("No token returned!");
        setAlertSeverity("error");
        setShowAlert(true);
      }
    } catch (error) {
      if (error.response?.status === 400) {
        setAlertMessage("Invalid username or password");
      } else if (error.response?.status === 401) {
        setAlertMessage("Invalid username or password");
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
      setAlertMessage(error.response?.data?.error || "Registration failed. Please try again.");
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
        backgroundColor: "#1D4ED8",
        position: "relative",
      }}
    >
      {/* Top-left back arrow removed */}

      <Paper
        elevation={12}
        sx={{
          padding: 6,
          borderRadius: 4,
          maxWidth: 560,
          width: "90%",
          textAlign: "center",
          backgroundColor: "#fff",
        }}
      >
        <Typography variant="h4" sx={{ mb: 1.5, fontWeight: 700, color: "#111827" }}>
          {isLoginMode ? "Login" : "Create account"}
        </Typography>
        <Typography variant="body1" sx={{ mb: 3, color: "#6B7280" }}>
          {isLoginMode
            ? "Enter your credentials to access your account"
            : "Fill in the details to create your admin account"}
        </Typography>

        {isLoginMode ? (
          // Login Form
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
            <Box sx={{
              border: "2px solid #FACC15",
              borderRadius: 2,
              p: 3,
              mb: 2.5,
              bgcolor: "#fff",
              boxShadow: "0 6px 18px rgba(0,0,0,0.06)"
            }}>
              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Username
              </Typography>
              <TextField
                placeholder="Enter your employee ID"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                disabled={loading}
                required
              />

              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Password
              </Typography>
              <TextField
                placeholder="Enter your password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                fullWidth
                sx={{ mb: 1 }}
                disabled={loading}
                required
              />
            </Box>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={loading}
              sx={{
                paddingY: 1.5,
                fontWeight: 700,
                fontSize: 16,
                textTransform: "none",
                mb: 2,
                background: "linear-gradient(90deg, #3B82F6 0%, #1E3A8A 100%)",
                boxShadow: "0 6px 16px rgba(30,58,138,0.25)",
                "&:hover": { 
                  background: "linear-gradient(90deg, #2563EB 0%, #1D4ED8 100%)" 
                },
                "&:disabled": {
                  background: "#93C5FD"
                }
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                "Login"
              )}
            </Button>

            <Typography variant="body2" sx={{ color: "#6B7280" }}>
              Don't have an account?{" "}
              <span
                onClick={switchToRegister}
                style={{
                  color: "#1D4ED8",
                  cursor: "pointer",
                  fontWeight: 600,
                  textDecoration: "underline"
                }}
              >
                Register
              </span>
            </Typography>
          </Box>
        ) : (
          // Register Form
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleRegister(); }}>
            <Box sx={{
              border: "2px solid #FACC15",
              borderRadius: 2,
              p: 3,
              mb: 2.5,
              bgcolor: "#fff",
              boxShadow: "0 6px 18px rgba(0,0,0,0.06)"
            }}>
              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Username
              </Typography>
              <TextField
                placeholder="Choose a username"
                type="text"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                disabled={loading}
                required
              />

              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Email
              </Typography>
              <TextField
                placeholder="Enter your email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                disabled={loading}
                required
              />

              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Password
              </Typography>
              <TextField
                placeholder="Create a password"
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                disabled={loading}
                required
              />

              <Typography sx={{ mb: 1, fontWeight: 600, color: "#111827", textAlign: "left" }}>
                Confirm Password
              </Typography>
              <TextField
                placeholder="Re-enter your password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                fullWidth
                sx={{ mb: 1 }}
                disabled={loading}
                required
              />
            </Box>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={loading}
              sx={{
                paddingY: 1.5,
                fontWeight: 700,
                fontSize: 16,
                textTransform: "none",
                mb: 2,
                background: "linear-gradient(90deg, #3B82F6 0%, #1E3A8A 100%)",
                boxShadow: "0 6px 16px rgba(30,58,138,0.25)",
                "&:hover": { 
                  background: "linear-gradient(90deg, #2563EB 0%, #1D4ED8 100%)" 
                },
                "&:disabled": {
                  background: "#93C5FD"
                }
              }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                "Register"
              )}
            </Button>

            <Typography variant="body2" sx={{ color: "#6B7280" }}>
              Already have an account?{" "}
              <span
                onClick={switchToLogin}
                style={{
                  color: "#1D4ED8",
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
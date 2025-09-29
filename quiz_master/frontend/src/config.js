const currentProtocol = typeof window !== "undefined" ? window.location.protocol : "http:";
const currentHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
const apiPort = process.env.REACT_APP_API_PORT || "8000";
const wsProtocol = currentProtocol === "https:" ? "wss" : "ws";

// export const API_BASE = process.env.REACT_APP_API_BASE || `${currentProtocol}//${currentHost}:${apiPort}`;
// export const WS_BASE = process.env.REACT_APP_WS_BASE || `${wsProtocol}://${currentHost}:${apiPort}`;

export const API_BASE = "https://quiz-master-5n65.onrender.com";
export const WS_BASE = "wss://quiz-master-5n65.onrender.com";


export const apiUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
};

export const wsUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${WS_BASE}${normalized}`;
};

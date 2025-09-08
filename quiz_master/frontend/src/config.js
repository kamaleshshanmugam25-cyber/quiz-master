export const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:8000";
export const WS_BASE = process.env.REACT_APP_WS_BASE || "ws://localhost:8000";

export const apiUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
};

export const wsUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${WS_BASE}${normalized}`;
};

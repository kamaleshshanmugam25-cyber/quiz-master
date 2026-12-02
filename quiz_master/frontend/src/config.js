const trimTrailingSlash = (value) => value.replace(/\/+$/, "");

const inferApiBase = () => {
  if (process.env.REACT_APP_API_BASE) {
    return trimTrailingSlash(process.env.REACT_APP_API_BASE);
  }

  // In production, REACT_APP_API_BASE must be set in Netlify env vars
  if (process.env.NODE_ENV === "production") {
    console.warn("REACT_APP_API_BASE is not set — API calls will fail in production");
    return "";
  }

  // Local dev: QuizProject backend runs on port 8001 (port 8000 is used by ERP system)
  const { protocol, hostname } = window.location;
  return `${protocol}//${hostname}:8001`;
};

const inferWsBase = () => {
  if (process.env.REACT_APP_WS_BASE) {
    return trimTrailingSlash(process.env.REACT_APP_WS_BASE);
  }

  // Netlify cannot proxy WebSocket connections.
  // Set REACT_APP_WS_BASE in Netlify environment variables to your WS endpoint.
  // Fallback for local dev:
  if (process.env.NODE_ENV !== "production") {
    const { hostname } = window.location;
    return `ws://${hostname}:8001`;
  }

  return "";
};

export const API_BASE = inferApiBase();
export const WS_BASE = inferWsBase();

export const apiUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
};

export const wsUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${WS_BASE}${normalized}`;
};

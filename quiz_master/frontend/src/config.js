const trimTrailingSlash = (value) => value.replace(/\/+$/, "");

const inferApiBase = () => {
  if (process.env.REACT_APP_API_BASE) {
    return trimTrailingSlash(process.env.REACT_APP_API_BASE);
  }

  if (typeof window === "undefined") {
    return "http://localhost:8000";
  }

  const { protocol, hostname, port } = window.location;
  const apiPort = process.env.REACT_APP_API_PORT || (port === "3000" ? "8000" : port);
  const portPart = apiPort ? `:${apiPort}` : "";
  return `${protocol}//${hostname}${portPart}`;
};

const inferWsBase = (apiBase) => {
  if (process.env.REACT_APP_WS_BASE) {
    return trimTrailingSlash(process.env.REACT_APP_WS_BASE);
  }

  return apiBase.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
};

export const API_BASE = inferApiBase();
export const WS_BASE = inferWsBase(API_BASE);

export const apiUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
};

export const wsUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${WS_BASE}${normalized}`;
};

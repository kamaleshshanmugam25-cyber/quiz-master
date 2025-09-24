const currentProtocol = typeof window !== "undefined" ? window.location.protocol : "http:";
const currentHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
const apiPort = process.env.REACT_APP_API_PORT || "8000";
const wsProtocol = currentProtocol === "https:" ? "wss" : "ws";

export const API_BASE = process.env.REACT_APP_API_BASE || `${currentProtocol}//${currentHost}:${apiPort}`;
export const WS_BASE = process.env.REACT_APP_WS_BASE || `${wsProtocol}://${currentHost}:${apiPort}`;

export const apiUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
};

export const wsUrl = (path) => {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${WS_BASE}${normalized}`;
};

// generate-config.js
const fs = require('fs');
const path = require('path');
const cfg = require('./frontend/config.js'); // your existing config.js

const out = {
  MONGO_URI: cfg.MONGO_URI,
  MONGO_DBNAME: cfg.MONGO_DBNAME
};

fs.writeFileSync(path.join(__dirname, 'config.json'), JSON.stringify(out, null, 2));
console.log('✅ config.json created successfully for Django');

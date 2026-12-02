import React, { createContext, useContext, useMemo, useState, useEffect } from "react";
import axios from "axios";
import { apiUrl } from "../config";

// Backend capability flag: current backend does not expose update_profile endpoint.
// Keep this false to avoid 404s; flip to true when backend adds the route.
const PROFILE_UPDATE_SUPPORTED = false;

const ProfileContext = createContext({
  profileImage: null,
  selectedAvatar: 0,
  profileVersion: 0,
  profileUsername: "",
  setProfileUsername: (_name) => {},
  setProfileImage: (_imageDataUrl, _opts) => {},
  setSelectedAvatar: (_avatarId, _opts) => {},
  clearProfileImage: (_opts) => {},
  refreshProfile: () => {}
});

export function ProfileProvider({ children }) {
  const [profileImage, setProfileImageState] = useState(() => {
    try {
      return sessionStorage.getItem("profileImage") || null;
    } catch {
      return null;
    }
  });

  const [selectedAvatar, setSelectedAvatarState] = useState(() => {
    try {
      const raw = sessionStorage.getItem("selectedAvatar") || "0";
      const parsed = parseInt(raw);
      return Number.isFinite(parsed) ? parsed : 0;
    } catch {
      return 0;
    }
  });

  const [profileVersion, setProfileVersion] = useState(0);
  const [profileUsername, setProfileUsernameState] = useState(() => {
    try {
      return sessionStorage.getItem("playerName") || localStorage.getItem("playerName") || "";
    } catch {
      return "";
    }
  });

  const setProfileUsername = (name) => {
    setProfileUsernameState(name || "");
    try {
      if (name) {
        sessionStorage.setItem("playerName", name);
        localStorage.setItem("playerName", name);
      }
    } catch {}
  };

  // Persist to sessionStorage (global keys). Per-session keys handled when sessionCode is provided in setters
  useEffect(() => {
    try { sessionStorage.setItem("selectedAvatar", String(selectedAvatar)); } catch {}
  }, [selectedAvatar]);

  useEffect(() => {
    try {
      if (profileImage) sessionStorage.setItem("profileImage", profileImage);
      else sessionStorage.removeItem("profileImage");
    } catch {}
  }, [profileImage]);

  const persistToBackend = async (opts = {}) => {
    if (!PROFILE_UPDATE_SUPPORTED) return; // no-op when endpoint is unavailable
    const { sessionCode, avatarId, imageDataUrl } = opts || {};
    if (!sessionCode) return; // best-effort only when we know the session
    try {
      await axios.post(
        apiUrl(`api/session/${encodeURIComponent(sessionCode)}/update_profile/`),
        {
          avatar_id: typeof avatarId === "number" ? avatarId : undefined,
          image_data: typeof imageDataUrl === "string" ? imageDataUrl : undefined,
        }
      );
    } catch (e) {
      // Silently ignore if backend route not present
      // console.debug("Profile update failed or endpoint missing", e?.response?.status);
    }
  };

  const setProfileImage = (imageDataUrl, opts = {}) => {
    setProfileImageState(imageDataUrl || null);
    // Choosing a custom image supersedes avatar visual precedence but does not change selectedAvatar value
    const sessionCode = opts.sessionCode ? String(opts.sessionCode) : null;
    if (sessionCode) {
      try { sessionStorage.setItem(`profileImage_${sessionCode}`, imageDataUrl || ""); } catch {}
    }
    persistToBackend({ sessionCode, imageDataUrl, avatarId: selectedAvatar }).finally(() => {
      try { localStorage.setItem("profile_version", String(Date.now())); } catch {}
      setProfileVersion((v) => v + 1);
      try { window.dispatchEvent(new Event("profile:updated")); } catch {}
    });
  };

  const clearProfileImage = (opts = {}) => {
    setProfileImageState(null);
    const sessionCode = opts.sessionCode ? String(opts.sessionCode) : null;
    if (sessionCode) {
      try { sessionStorage.removeItem(`profileImage_${sessionCode}`); } catch {}
    }
    persistToBackend({ sessionCode, avatarId: selectedAvatar, imageDataUrl: null }).finally(() => {
      try { localStorage.setItem("profile_version", String(Date.now())); } catch {}
      setProfileVersion((v) => v + 1);
      try { window.dispatchEvent(new Event("profile:updated")); } catch {}
    });
  };

  const setSelectedAvatar = (avatarId, opts = {}) => {
    const id = Number(avatarId) || 0;
    setSelectedAvatarState(id);
    // Selecting an avatar should clear custom image for visual precedence
    setProfileImageState(null);
    const sessionCode = opts.sessionCode ? String(opts.sessionCode) : null;
    if (sessionCode) {
      try {
        sessionStorage.setItem(`selectedAvatar_${sessionCode}`, String(id));
        sessionStorage.removeItem(`profileImage_${sessionCode}`);
      } catch {}
    }
    persistToBackend({ sessionCode, avatarId: id, imageDataUrl: null }).finally(() => {
      try { localStorage.setItem("profile_version", String(Date.now())); } catch {}
      setProfileVersion((v) => v + 1);
      try { window.dispatchEvent(new Event("profile:updated")); } catch {}
    });
  };

  const refreshProfile = () => {
    try { localStorage.setItem("profile_version", String(Date.now())); } catch {}
    setProfileVersion((v) => v + 1);
    try { window.dispatchEvent(new Event("profile:updated")); } catch {}
  };

  const value = useMemo(
    () => ({
      profileImage,
      selectedAvatar,
      profileVersion,
      profileUsername,
      setProfileUsername,
      setProfileImage,
      setSelectedAvatar,
      clearProfileImage,
      refreshProfile,
    }),
    [profileImage, selectedAvatar, profileVersion, profileUsername]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  return useContext(ProfileContext);
}
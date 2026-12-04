import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { apiUrl } from "./config";

export const THEME_STORAGE_KEY = "quiz_background_theme_payload";
export const THEME_CHANNEL_NAME = "quiz_theme_updates";
export const THEME_EVENT_NAME = "quiz:theme-updated";
export const PURE_IMAGE_MODE = "no-overlay";

export const PLAYER_THEME_STORAGE_KEY = "quiz_player_background_theme_payload";
export const PLAYER_THEME_CHANNEL_NAME = "quiz_player_theme_updates";
export const PLAYER_THEME_EVENT_NAME = "quiz:player-theme-updated";

export const BACKGROUND_PRESETS = {
  "ocean-gold": {
    id: "ocean-gold",
    name: "Ocean Teal & Gold",
    description: "Signature crisp light arena with ocean teal and warm gold waves",
    isDark: false,
    pageBg:
      "radial-gradient(ellipse at 50% 18%, #FFFFFF 0%, #E8F7FC 44%, #CBEBF5 100%)",
    lobbyBg:
      "radial-gradient(circle at 12% 18%, rgba(1, 148, 180, 0.10) 0%, transparent 44%), radial-gradient(circle at 88% 14%, rgba(244, 190, 56, 0.14) 0%, transparent 42%), linear-gradient(160deg, #F8FAFC 0%, #E6F7FA 55%, #FFF8E6 100%)",
    imageOverlay:
      "linear-gradient(180deg, rgba(248, 250, 252, 0.72) 0%, rgba(230, 247, 250, 0.64) 50%, rgba(203, 235, 245, 0.76) 100%)",
    headingColor: "#102A3A",
    accentColor: "#0194B4",
    subtextColor: "#334155",
    gridDotColor: "rgba(1, 148, 180, 0.14)",
    auroraPrimary: "rgba(1, 148, 180, 0.16)",
    auroraSecondary: "rgba(244, 190, 56, 0.18)",
    spotlightBeamLeft: "rgba(1, 148, 180, 0.18)",
    spotlightBeamRight: "rgba(244, 190, 56, 0.20)",
    ribbonTealStart: "#01738D",
    ribbonTealMid: "#0194B4",
    ribbonGold: "#F4BE38",
    ribbonGoldMid: "#FDE047",
    ringPrimary: "rgba(1, 148, 180, 0.26)",
    ringSecondary: "rgba(244, 190, 56, 0.42)",
    swatchColors: ["#FFFFFF", "#0194B4", "#F4BE38"],
  },
  "midnight-aurora": {
    id: "midnight-aurora",
    name: "Midnight Aurora",
    description: "Deep navy night stage with glowing cyan & gold spotlights",
    isDark: true,
    pageBg:
      "radial-gradient(ellipse at 50% 16%, #183652 0%, #0B1B2E 52%, #050D18 100%)",
    lobbyBg:
      "radial-gradient(circle at 18% 20%, rgba(56, 189, 248, 0.16) 0%, transparent 46%), radial-gradient(circle at 84% 16%, rgba(244, 190, 56, 0.16) 0%, transparent 44%), linear-gradient(160deg, #091526 0%, #0D2238 55%, #050D18 100%)",
    imageOverlay:
      "linear-gradient(180deg, rgba(9, 21, 38, 0.72) 0%, rgba(11, 27, 46, 0.62) 50%, rgba(5, 13, 24, 0.80) 100%)",
    headingColor: "#F8FAFC",
    accentColor: "#38BDF8",
    subtextColor: "#CBD5E1",
    gridDotColor: "rgba(56, 189, 248, 0.18)",
    auroraPrimary: "rgba(56, 189, 248, 0.22)",
    auroraSecondary: "rgba(244, 190, 56, 0.20)",
    spotlightBeamLeft: "rgba(56, 189, 248, 0.24)",
    spotlightBeamRight: "rgba(244, 190, 56, 0.22)",
    ribbonTealStart: "#0369A1",
    ribbonTealMid: "#38BDF8",
    ribbonGold: "#F4BE38",
    ribbonGoldMid: "#FDE047",
    ringPrimary: "rgba(56, 189, 248, 0.30)",
    ringSecondary: "rgba(244, 190, 56, 0.45)",
    swatchColors: ["#091526", "#38BDF8", "#F4BE38"],
  },
  "royal-sunset": {
    id: "royal-sunset",
    name: "Royal Sunset",
    description: "Warm golden-peach and rose studio horizon with amber highlights",
    isDark: false,
    pageBg:
      "radial-gradient(ellipse at 50% 18%, #FFFBEB 0%, #FFEDD5 46%, #FCE7F3 100%)",
    lobbyBg:
      "radial-gradient(circle at 15% 18%, rgba(249, 115, 22, 0.14) 0%, transparent 45%), radial-gradient(circle at 85% 18%, rgba(236, 72, 153, 0.12) 0%, transparent 44%), linear-gradient(160deg, #FFFDF7 0%, #FFEDD5 55%, #FCE7F3 100%)",
    imageOverlay:
      "linear-gradient(180deg, rgba(255, 251, 235, 0.74) 0%, rgba(255, 237, 213, 0.64) 50%, rgba(252, 231, 243, 0.76) 100%)",
    headingColor: "#1E1B4B",
    accentColor: "#D97706",
    subtextColor: "#475569",
    gridDotColor: "rgba(217, 119, 6, 0.15)",
    auroraPrimary: "rgba(249, 115, 22, 0.18)",
    auroraSecondary: "rgba(236, 72, 153, 0.16)",
    spotlightBeamLeft: "rgba(249, 115, 22, 0.20)",
    spotlightBeamRight: "rgba(244, 190, 56, 0.24)",
    ribbonTealStart: "#EA580C",
    ribbonTealMid: "#F97316",
    ribbonGold: "#F4BE38",
    ribbonGoldMid: "#FDE047",
    ringPrimary: "rgba(234, 88, 12, 0.24)",
    ringSecondary: "rgba(236, 72, 153, 0.30)",
    swatchColors: ["#FFFBEB", "#F97316", "#EC4899"],
  },
  "emerald-arena": {
    id: "emerald-arena",
    name: "Emerald Arena",
    description: "Fresh mint and emerald championship backdrop with gold trim",
    isDark: false,
    pageBg:
      "radial-gradient(ellipse at 50% 18%, #FFFFFF 0%, #ECFDF5 46%, #CCFBF1 100%)",
    lobbyBg:
      "radial-gradient(circle at 14% 18%, rgba(16, 185, 129, 0.14) 0%, transparent 44%), radial-gradient(circle at 86% 16%, rgba(244, 190, 56, 0.16) 0%, transparent 44%), linear-gradient(160deg, #F8FAFC 0%, #ECFDF5 55%, #CCFBF1 100%)",
    imageOverlay:
      "linear-gradient(180deg, rgba(248, 250, 252, 0.72) 0%, rgba(236, 253, 245, 0.64) 50%, rgba(204, 251, 241, 0.76) 100%)",
    headingColor: "#064E3B",
    accentColor: "#059669",
    subtextColor: "#334155",
    gridDotColor: "rgba(5, 150, 105, 0.14)",
    auroraPrimary: "rgba(16, 185, 129, 0.18)",
    auroraSecondary: "rgba(244, 190, 56, 0.18)",
    spotlightBeamLeft: "rgba(16, 185, 129, 0.18)",
    spotlightBeamRight: "rgba(244, 190, 56, 0.20)",
    ribbonTealStart: "#047857",
    ribbonTealMid: "#10B981",
    ribbonGold: "#F4BE38",
    ribbonGoldMid: "#FDE047",
    ringPrimary: "rgba(16, 185, 129, 0.28)",
    ringSecondary: "rgba(244, 190, 56, 0.42)",
    swatchColors: ["#FFFFFF", "#10B981", "#F4BE38"],
  },
  "cosmic-neon": {
    id: "cosmic-neon",
    name: "Cosmic Neon",
    description: "Electric violet & deep indigo arena with radiant neon accents",
    isDark: true,
    pageBg:
      "radial-gradient(ellipse at 50% 16%, #31156E 0%, #190C3E 52%, #0A051C 100%)",
    lobbyBg:
      "radial-gradient(circle at 18% 20%, rgba(168, 85, 247, 0.22) 0%, transparent 46%), radial-gradient(circle at 84% 16%, rgba(56, 189, 248, 0.18) 0%, transparent 44%), linear-gradient(160deg, #12082B 0%, #1E1048 55%, #090418 100%)",
    imageOverlay:
      "linear-gradient(180deg, rgba(25, 12, 62, 0.72) 0%, rgba(49, 21, 110, 0.60) 50%, rgba(10, 5, 28, 0.80) 100%)",
    headingColor: "#F8FAFC",
    accentColor: "#C084FC",
    subtextColor: "#DDD6FE",
    gridDotColor: "rgba(192, 132, 252, 0.20)",
    auroraPrimary: "rgba(168, 85, 247, 0.24)",
    auroraSecondary: "rgba(56, 189, 248, 0.20)",
    spotlightBeamLeft: "rgba(168, 85, 247, 0.26)",
    spotlightBeamRight: "rgba(56, 189, 248, 0.24)",
    ribbonTealStart: "#6D28D9",
    ribbonTealMid: "#06B6D4",
    ribbonGold: "#F4BE38",
    ribbonGoldMid: "#FDE047",
    ringPrimary: "rgba(192, 132, 252, 0.34)",
    ringSecondary: "rgba(56, 189, 248, 0.36)",
    swatchColors: ["#190C3E", "#A855F7", "#06B6D4"],
  },
};

export const CUSTOM_GRADIENT_OPTIONS = [
  {
    label: "Ocean Mist",
    value: "linear-gradient(145deg, #F0FDFA 0%, #CCFBF1 50%, #FEF3C7 100%)",
  },
  {
    label: "Deep Slate",
    value: "linear-gradient(145deg, #0F172A 0%, #1E293B 55%, #0B3B4C 100%)",
  },
  {
    label: "Indigo Gold",
    value: "linear-gradient(145deg, #1E1B4B 0%, #312E81 55%, #0F766E 100%)",
  },
  {
    label: "Warm Ivory",
    value: "linear-gradient(145deg, #FFFDF7 0%, #FEF3C7 55%, #E0F2FE 100%)",
  },
];

export const DEFAULT_THEME_PAYLOAD = {
  theme_id: "ocean-gold",
  custom_gradient: "",
  custom_image_url: "",
  updated_at: null,
};

export function resolveThemeImageUrl(rawUrl) {
  const val = String(rawUrl || "").trim();
  if (!val) return "";
  if (
    val.startsWith("http://") ||
    val.startsWith("https://") ||
    val.startsWith("data:image/")
  ) {
    return val;
  }
  if (val.startsWith("/")) {
    return apiUrl(val);
  }
  return apiUrl(`/${val}`);
}

function isDarkColorValue(value) {
  const lower = String(value || "").toLowerCase();
  return (
    lower.includes("#0") ||
    lower.includes("#1") ||
    lower.includes("#2") ||
    lower.includes("#3") ||
    lower.includes("0f172a") ||
    lower.includes("1e1b4b") ||
    lower.includes("1e293b")
  );
}

export function resolveBackgroundTheme(payload) {
  const safe = payload && typeof payload === "object" ? payload : DEFAULT_THEME_PAYLOAD;
  const themeId = safe.theme_id || "ocean-gold";
  const resolvedImageUrl = resolveThemeImageUrl(safe.custom_image_url);
  const customGrad = String(safe.custom_gradient || "").trim();
  const wantsPureImage = customGrad === PURE_IMAGE_MODE;
  const isPureImage = Boolean(resolvedImageUrl && wantsPureImage);

  if (themeId !== "custom") {
    const preset = BACKGROUND_PRESETS[themeId] || BACKGROUND_PRESETS["ocean-gold"];

    return {
      ...preset,
      theme_id: preset.id,
      imageOverlay: isPureImage ? "" : preset.imageOverlay,
      isDark: isPureImage ? true : preset.isDark,
      isPureImage,
      wantsPureImage,
      headingColor: isPureImage ? "#F8FAFC" : preset.headingColor,
      accentColor: isPureImage
        ? preset.isDark
          ? preset.accentColor
          : "#38BDF8"
        : preset.accentColor,
      subtextColor: isPureImage ? "#E2E8F0" : preset.subtextColor,
      custom_gradient: wantsPureImage ? PURE_IMAGE_MODE : "",
      custom_image_url: String(safe.custom_image_url || ""),
      resolvedImageUrl,
    };
  }

  const base = BACKGROUND_PRESETS["ocean-gold"];
  const validGrad = wantsPureImage ? "" : customGrad;
  const darkCustom = resolvedImageUrl ? true : isDarkColorValue(validGrad);
  const customOverlay =
    resolvedImageUrl && !isPureImage
      ? "linear-gradient(180deg, rgba(10, 22, 36, 0.42) 0%, rgba(10, 22, 36, 0.52) 100%)"
      : "";

  const pageBg = validGrad || base.pageBg;

  return {
    ...base,
    id: "custom",
    theme_id: "custom",
    name: "Custom Design",
    description: resolvedImageUrl ? "Custom uploaded image background" : "Custom gradient background",
    isDark: darkCustom,
    isPureImage,
    wantsPureImage,
    pageBg,
    lobbyBg: pageBg,
    imageOverlay: customOverlay,
    headingColor: darkCustom ? "#F8FAFC" : "#102A3A",
    accentColor: darkCustom ? "#38BDF8" : "#0194B4",
    subtextColor: darkCustom ? "#E2E8F0" : "#334155",
    custom_gradient: wantsPureImage ? PURE_IMAGE_MODE : validGrad,
    custom_image_url: String(safe.custom_image_url || ""),
    resolvedImageUrl,
  };
}

/**
 * Returns non-shorthand React style properties so gradient/image backgrounds
 * render consistently in browsers and JSDOM without CSS shorthand drops.
 */
export function getThemeBackgroundStyle(theme, variant = "page") {
  const safeTheme = theme || BACKGROUND_PRESETS["ocean-gold"];

  if (safeTheme.resolvedImageUrl) {
    return {
      backgroundColor: safeTheme.isDark ? "#050D18" : "#F8FAFC",
      backgroundImage: `url("${safeTheme.resolvedImageUrl}")`,
      backgroundPosition: "center",
      backgroundSize: "cover",
      backgroundRepeat: "no-repeat",
    };
  }

  const rawBg = (variant === "lobby" ? safeTheme.lobbyBg : safeTheme.pageBg) || "";
  const hasCssImageLayer = /gradient\(|url\(/i.test(rawBg);

  if (hasCssImageLayer) {
    return {
      backgroundColor: safeTheme.isDark ? "#050D18" : "#F8FAFC",
      backgroundImage: rawBg,
      backgroundPosition: "center",
      backgroundSize: "cover",
      backgroundRepeat: "no-repeat",
    };
  }

  return {
    backgroundColor: rawBg || (safeTheme.isDark ? "#050D18" : "#F8FAFC"),
    backgroundImage: "none",
    backgroundPosition: "center",
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
  };
}

/**
 * Returns a translucent theme tint overlay style to blend an uploaded
 * background photo with the active preset's color palette.
 */
export function getThemeOverlayStyle(theme) {
  if (theme?.isPureImage || !theme?.resolvedImageUrl || !theme?.imageOverlay) {
    return null;
  }
  return {
    position: "absolute",
    inset: 0,
    backgroundImage: theme.imageOverlay,
    pointerEvents: "none",
  };
}

function getActiveSessionCode(explicitSessionCode = "") {
  const explicit = String(explicitSessionCode || "").trim().toUpperCase();
  if (explicit) return explicit;
  if (typeof window === "undefined") return "";
  const match = String(window.location?.pathname || "").match(
    /\/(?:lobby|answer|result)\/([^/?#]+)/i
  );
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]).trim().toUpperCase();
    } catch {
      return match[1].trim().toUpperCase();
    }
  }
  try {
    const sid = sessionStorage.getItem("sessionId");
    if (sid) return String(sid).trim().toUpperCase();
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i) || "";
      if (key.startsWith("playerName_") && key.length > "playerName_".length) {
        return key.slice("playerName_".length).trim().toUpperCase();
      }
    }
  } catch {}
  return "";
}

export function getActivePlayerThemeKey(explicitSessionCode = "") {
  if (typeof window === "undefined") return "";
  try {
    const code = getActiveSessionCode(explicitSessionCode);
    const scopedName = code ? sessionStorage.getItem(`playerName_${code}`) : "";
    const rawName = scopedName || sessionStorage.getItem("playerName") || "";
    const normalizedName = rawName.trim().toLowerCase();
    if (code && normalizedName && normalizedName !== "guest") {
      return `${code}::${normalizedName}`;
    }
    if (normalizedName && normalizedName !== "guest") {
      return `player::${normalizedName}`;
    }
    let tabId = sessionStorage.getItem("quiz_player_tab_id");
    if (!tabId) {
      tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem("quiz_player_tab_id", tabId);
    }
    return `tab::${tabId}`;
  } catch {
    return "";
  }
}

export function getPlayerThemeStorageKey(playerKey = getActivePlayerThemeKey()) {
  if (!playerKey) return PLAYER_THEME_STORAGE_KEY;
  return `${PLAYER_THEME_STORAGE_KEY}__${playerKey.replace(/[^a-z0-9:_-]/gi, "_")}`;
}

function normalizeThemePayload(payload) {
  return {
    theme_id: payload?.theme_id || "ocean-gold",
    custom_gradient: payload?.custom_gradient || "",
    custom_image_url: payload?.custom_image_url || "",
    updated_at: payload?.updated_at || new Date().toISOString(),
  };
}

function readStoredThemeByKey(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_THEME_PAYLOAD;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : DEFAULT_THEME_PAYLOAD;
  } catch {
    return DEFAULT_THEME_PAYLOAD;
  }
}

function persistThemeByChannel(payload, { storageKey, eventName, channelName }) {
  const normalized = normalizeThemePayload(payload);

  try {
    localStorage.setItem(storageKey, JSON.stringify(normalized));
  } catch {}

  try {
    window.dispatchEvent(new CustomEvent(eventName, { detail: normalized }));
  } catch {}

  if (channelName) {
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const bc = new BroadcastChannel(channelName);
        bc.postMessage({ type: "theme_update", theme: normalized });
        bc.close();
      }
    } catch {}
  }

  return normalized;
}

export function readStoredBackgroundTheme() {
  return readStoredThemeByKey(THEME_STORAGE_KEY);
}

export function persistAndBroadcastTheme(payload) {
  return persistThemeByChannel(payload, {
    storageKey: THEME_STORAGE_KEY,
    eventName: THEME_EVENT_NAME,
    channelName: THEME_CHANNEL_NAME,
  });
}

export function readStoredPlayerBackgroundTheme(explicitSessionCode = "") {
  const playerKey = getActivePlayerThemeKey(explicitSessionCode);
  const scopedKey = getPlayerThemeStorageKey(playerKey);

  try {
    const sessionRaw = sessionStorage.getItem(scopedKey);
    if (sessionRaw) {
      const parsed = JSON.parse(sessionRaw);
      if (parsed && typeof parsed === "object" && parsed.theme_id) {
        return parsed;
      }
    }
  } catch {}

  try {
    const scopedLocalRaw = localStorage.getItem(scopedKey);
    if (scopedLocalRaw) {
      const parsed = JSON.parse(scopedLocalRaw);
      if (parsed && typeof parsed === "object" && parsed.theme_id) {
        return parsed;
      }
    }
  } catch {}

  try {
    const sharedRaw = localStorage.getItem(PLAYER_THEME_STORAGE_KEY);
    if (sharedRaw) {
      const parsed = JSON.parse(sharedRaw);
      if (
        parsed &&
        typeof parsed === "object" &&
        parsed.theme_id &&
        (!parsed.player_key || parsed.player_key === playerKey)
      ) {
        return parsed;
      }
    }
  } catch {}

  return DEFAULT_THEME_PAYLOAD;
}

export function persistAndBroadcastPlayerTheme(payload, explicitSessionCode = "") {
  const playerKey = getActivePlayerThemeKey(explicitSessionCode);
  const scopedKey = getPlayerThemeStorageKey(playerKey);
  const normalized = {
    ...normalizeThemePayload(payload),
    ...(playerKey ? { player_key: playerKey } : {}),
  };

  try {
    sessionStorage.setItem(scopedKey, JSON.stringify(normalized));
  } catch {}

  try {
    localStorage.setItem(scopedKey, JSON.stringify(normalized));
  } catch {}

  try {
    localStorage.setItem(PLAYER_THEME_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}

  try {
    window.dispatchEvent(
      new CustomEvent(PLAYER_THEME_EVENT_NAME, { detail: normalized })
    );
  } catch {}

  return normalized;
}

function useSyncedTheme({
  storageKey,
  eventName,
  channelName,
  fetchRemote = false,
  syncAcrossTabs = true,
  isPlayerScoped = false,
  sessionCode = "",
  overridePayload = null,
}) {
  const [themePayload, setThemePayload] = useState(() =>
    isPlayerScoped
      ? readStoredPlayerBackgroundTheme(sessionCode)
      : readStoredThemeByKey(storageKey)
  );

  const applyThemePayload = useCallback(
    (next) => {
      if (!next || typeof next !== "object") return;
      setThemePayload(next);
      if (isPlayerScoped) {
        persistAndBroadcastPlayerTheme(next, sessionCode);
        return;
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
    },
    [storageKey, isPlayerScoped, sessionCode]
  );

  useEffect(() => {
    if (overridePayload) return undefined;

    if (isPlayerScoped) {
      setThemePayload(readStoredPlayerBackgroundTheme(sessionCode));
    }

    let active = true;
    const refreshFromApi = () => {
      if (!fetchRemote) return;
      axios
        .get(apiUrl("api/background-theme/"))
        .then((res) => {
          if (active && res?.data?.theme_id) {
            const stored = readStoredThemeByKey(storageKey);
            if (res.data.updated_at || !stored?.updated_at) {
              applyThemePayload(res.data);
            }
          }
        })
        .catch(() => {});
    };

    if (fetchRemote) {
      refreshFromApi();
    }

    const onCustomEvent = (ev) => {
      if (ev?.detail?.theme_id) {
        if (isPlayerScoped) {
          const activeKey = getActivePlayerThemeKey(sessionCode);
          if (ev.detail.player_key && activeKey && ev.detail.player_key !== activeKey) {
            return;
          }
        }
        setThemePayload(ev.detail);
      }
    };
    const onStorage = (ev) => {
      if (!syncAcrossTabs) return;
      if (ev.key === storageKey && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue);
          if (parsed?.theme_id) applyThemePayload(parsed);
        } catch {}
      }
    };

    const onVisibility = () => {
      if (
        fetchRemote &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        refreshFromApi();
      }
    };

    window.addEventListener(eventName, onCustomEvent);
    if (syncAcrossTabs) {
      window.addEventListener("storage", onStorage);
    }
    if (fetchRemote) {
      window.addEventListener("focus", refreshFromApi);
      document.addEventListener("visibilitychange", onVisibility);
    }

    const pollTimer = fetchRemote
      ? setInterval(() => {
          if (typeof document === "undefined" || document.visibilityState !== "hidden") {
            refreshFromApi();
          }
        }, 5000)
      : null;

    let bc = null;
    if (syncAcrossTabs && channelName) {
      try {
        if (typeof BroadcastChannel !== "undefined") {
          bc = new BroadcastChannel(channelName);
          bc.onmessage = (ev) => {
            if (ev?.data?.type === "theme_update" && ev?.data?.theme) {
              applyThemePayload(ev.data.theme);
            }
          };
        }
      } catch {}
    }

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
      window.removeEventListener(eventName, onCustomEvent);
      if (syncAcrossTabs) {
        window.removeEventListener("storage", onStorage);
      }
      if (fetchRemote) {
        window.removeEventListener("focus", refreshFromApi);
        document.removeEventListener("visibilitychange", onVisibility);
      }
      try {
        bc?.close();
      } catch {}
    };
  }, [
    storageKey,
    eventName,
    channelName,
    fetchRemote,
    syncAcrossTabs,
    isPlayerScoped,
    sessionCode,
    overridePayload,
    applyThemePayload,
  ]);

  const effectivePayload = overridePayload || themePayload;
  const theme = useMemo(
    () => resolveBackgroundTheme(effectivePayload),
    [effectivePayload]
  );

  return { theme, themePayload: effectivePayload, setThemePayload: applyThemePayload };
}

export function useBackgroundTheme(overridePayload = null) {
  return useSyncedTheme({
    storageKey: THEME_STORAGE_KEY,
    eventName: THEME_EVENT_NAME,
    channelName: THEME_CHANNEL_NAME,
    fetchRemote: true,
    syncAcrossTabs: true,
    isPlayerScoped: false,
    sessionCode: "",
    overridePayload,
  });
}

export function usePlayerBackgroundTheme(overridePayload = null, sessionCode = "") {
  return useSyncedTheme({
    storageKey: PLAYER_THEME_STORAGE_KEY,
    eventName: PLAYER_THEME_EVENT_NAME,
    channelName: null,
    fetchRemote: false,
    syncAcrossTabs: false,
    isPlayerScoped: true,
    sessionCode,
    overridePayload,
  });
}

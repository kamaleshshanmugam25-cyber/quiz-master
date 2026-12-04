import React, { useState } from "react";
import { Palette, RotateCcw, X } from "lucide-react";
import BackgroundPresetGrid from "./BackgroundPresetGrid";
import {
  BACKGROUND_PRESETS,
  DEFAULT_THEME_PAYLOAD,
  PURE_IMAGE_MODE,
  persistAndBroadcastPlayerTheme,
  usePlayerBackgroundTheme,
} from "../backgroundThemes";

const MAX_PLAYER_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

/**
 * Modal dialog allowing individual players to personalize their own
 * lobby, live-answer, and result screen backgrounds without touching the admin stage theme.
 */
export default function PlayerBackgroundModal({ onClose, sessionCode = "" }) {
  const { theme, themePayload } = usePlayerBackgroundTheme(null, sessionCode);
  const [feedback, setFeedback] = useState(null);
  const [uploading, setUploading] = useState(false);

  const activeThemeId =
    themePayload.theme_id === "custom" ? "ocean-gold" : themePayload.theme_id;
  const activePresetName = BACKGROUND_PRESETS[activeThemeId]?.name || "Theme";
  const imageWithColor = themePayload.custom_gradient !== PURE_IMAGE_MODE;
  const activeModeGradient = imageWithColor ? "" : PURE_IMAGE_MODE;

  const applyPlayerTheme = (nextPayload, message) => {
    try {
      persistAndBroadcastPlayerTheme(nextPayload, sessionCode);
      if (message) {
        setFeedback({ ok: true, msg: message });
      }
    } catch {
      setFeedback({
        ok: false,
        msg: "Unable to save background setting in this browser.",
      });
    }
  };

  const handleSelectPreset = (presetId) => {
    const presetName = BACKGROUND_PRESETS[presetId]?.name || presetId;
    applyPlayerTheme(
      {
        theme_id: presetId,
        custom_gradient: activeModeGradient,
        custom_image_url: themePayload.custom_image_url || "",
      },
      `${presetName} applied to your player screens!`
    );
  };

  const handleSelectImageFile = (file) => {
    if (!file) return;
    setFeedback(null);

    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type)) {
      setFeedback({
        ok: false,
        msg: "Unsupported format. Please use PNG, JPG, WEBP, or GIF.",
      });
      return;
    }

    if (file.size > MAX_PLAYER_IMAGE_BYTES) {
      setFeedback({
        ok: false,
        msg: "Image too large. Please choose a file under 2 MB.",
      });
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      setUploading(false);
      if (!dataUrl) {
        setFeedback({
          ok: false,
          msg: "Could not read selected image file.",
        });
        return;
      }
      applyPlayerTheme(
        {
          theme_id: activeThemeId,
          custom_gradient: activeModeGradient,
          custom_image_url: dataUrl,
        },
        imageWithColor
          ? `Background image blended with ${activePresetName}!`
          : "Background image applied without theme color!"
      );
    };
    reader.onerror = () => {
      setUploading(false);
      setFeedback({
        ok: false,
        msg: "Could not read selected image file.",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleToggleImageMode = (useColor) => {
    applyPlayerTheme(
      {
        theme_id: activeThemeId,
        custom_gradient: useColor ? "" : PURE_IMAGE_MODE,
        custom_image_url: themePayload.custom_image_url || "",
      },
      useColor
        ? `Image blended with ${activePresetName}!`
        : "Using just your background image without theme color!"
    );
  };

  const handleRemoveImage = () => {
    applyPlayerTheme(
      {
        theme_id: activeThemeId,
        custom_gradient: "",
        custom_image_url: "",
      },
      `Removed custom image. ${activePresetName} restored.`
    );
  };

  const handleResetDefault = () => {
    applyPlayerTheme(
      { ...DEFAULT_THEME_PAYLOAD },
      "Reset to Ocean Teal & Gold default!"
    );
  };

  return (
    <div
      data-testid="player-background-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Your Background"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 360,
        background: "rgba(15, 23, 42, 0.62)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#FFFFFF",
          border: "1.5px solid #CFE6EE",
          borderRadius: 24,
          maxWidth: 660,
          width: "100%",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.24)",
        }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F7FA] border border-[#98E8DE] flex items-center justify-center shrink-0">
              <Palette size={19} className="text-[#01738D]" />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#64748B]">
                Background Design
              </div>
              <h2
                className="font-extrabold text-[#172B3A] leading-tight m-0"
                style={{ fontSize: "1.125rem" }}
              >
                Choose Your Background
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close background picker"
            className="w-9 h-9 rounded-full bg-white border border-[#E2E8F0] text-[#172B3A] hover:bg-[#F4BE38] hover:border-[#F4BE38] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border ${
                feedback.ok
                  ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                  : "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <BackgroundPresetGrid
            selectedThemeId={themePayload.theme_id}
            customImageUrl={themePayload.custom_image_url || ""}
            previewTheme={theme}
            onSelectPreset={handleSelectPreset}
            onSelectImageFile={handleSelectImageFile}
            onRemoveImage={handleRemoveImage}
            imageWithColor={imageWithColor}
            onToggleImageMode={handleToggleImageMode}
            uploading={uploading}
            animateCards={false}
          />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC]">
          <span className="text-[11px] font-medium text-[#64748B]">
            Updates your lobby, quiz, and result screens privately.
          </span>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F4BE38] hover:border-[#F4BE38] text-[#172B3A] text-xs font-bold cursor-pointer transition-colors"
            >
              <RotateCcw size={13} />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="qm-btn-teal px-5 py-2 text-xs font-bold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

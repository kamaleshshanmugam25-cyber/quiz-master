import React, { useRef } from "react";
import { Check, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { AnimatedCard } from "./MotionContainers";
import {
  BACKGROUND_PRESETS,
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  resolveBackgroundTheme,
} from "../backgroundThemes";

/**
 * Reusable preset theme & theme-blended image grid shared by
 * Admin Background Design and Player Background Design screens.
 */
export default function BackgroundPresetGrid({
  selectedThemeId,
  customImageUrl = "",
  previewTheme,
  onSelectPreset,
  onSelectImageFile,
  onRemoveImage,
  imageWithColor = true,
  onToggleImageMode,
  uploading = false,
  disabled = false,
  animateCards = true,
  columnsClass = "grid grid-cols-1 sm:grid-cols-2 gap-3",
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onSelectImageFile) {
      onSelectImageFile(file);
    }
    if (e.target) {
      e.target.value = "";
    }
  };

  const renderCardWrapper = (idx, key, className, child) => {
    if (!animateCards) {
      return (
        <div key={key} className={className}>
          {child}
        </div>
      );
    }
    return (
      <AnimatedCard
        key={key}
        index={idx}
        hoverLift={false}
        className={className}
      >
        {child}
      </AnimatedCard>
    );
  };

  return (
    <div className={columnsClass}>
      {Object.values(BACKGROUND_PRESETS).map((preset, idx) => {
        const selected = selectedThemeId === preset.id;
        const cardResolved = resolveBackgroundTheme({
          theme_id: preset.id,
          custom_image_url: customImageUrl || "",
        });
        const cardOverlay = getThemeOverlayStyle(cardResolved);

        return renderCardWrapper(
          idx,
          preset.id,
          "rounded-2xl",
          <button
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            data-testid={`preset-card-${preset.id}`}
            className={`w-full text-left rounded-2xl p-3.5 border-2 transition-all cursor-pointer ${
              selected
                ? "border-[#0194B4] bg-[#F2FBFC] shadow-md"
                : "border-[#E2E8F0] bg-white hover:border-[#0194B4]/50"
            }`}
          >
            <div
              className="h-20 rounded-xl mb-3 relative overflow-hidden border border-black/10"
              style={getThemeBackgroundStyle(cardResolved, "page")}
            >
              {cardOverlay && <div aria-hidden="true" style={cardOverlay} />}
              <div
                className="absolute bottom-0 inset-x-0 h-5 opacity-75"
                style={{
                  background: `linear-gradient(90deg, ${preset.ribbonTealStart}, ${preset.ribbonGold}, ${preset.ribbonTealMid})`,
                }}
              />
              {selected && (
                <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#0194B4] text-white flex items-center justify-center shadow">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#172B3A]">
                {preset.name}
              </span>
              <div className="flex items-center gap-1">
                {preset.swatchColors.map((hex) => (
                  <span
                    key={hex}
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ background: hex }}
                  />
                ))}
              </div>
            </div>
          </button>
        );
      })}

      {/* 6th Card: Theme-Matched Background Image Upload */}
      {renderCardWrapper(
        5,
        "theme-image-upload",
        "rounded-2xl",
        <div
          data-testid="theme-image-card"
          className={`h-full rounded-2xl p-3.5 border-2 transition-all flex flex-col justify-between ${
            previewTheme.resolvedImageUrl
              ? "border-[#0194B4] bg-[#F2FBFC] shadow-md"
              : "border-dashed border-[#0194B4]/45 bg-[#F8FAFC]"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload theme background image"
          />

          <div
            className="h-20 rounded-xl mb-3 relative overflow-hidden border border-black/10 flex items-center justify-center"
            style={getThemeBackgroundStyle(previewTheme, "page")}
          >
            {getThemeOverlayStyle(previewTheme) && (
              <div aria-hidden="true" style={getThemeOverlayStyle(previewTheme)} />
            )}
            {previewTheme.resolvedImageUrl ? (
              <>
                {!previewTheme.isPureImage && (
                  <div
                    className="absolute bottom-0 inset-x-0 h-5 opacity-75"
                    style={{
                      background: `linear-gradient(90deg, ${previewTheme.ribbonTealStart}, ${previewTheme.ribbonGold}, ${previewTheme.ribbonTealMid})`,
                    }}
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white/90 text-[#172B3A] shadow-sm">
                  <ImageIcon size={12} className="text-[#0194B4]" />
                  <span>
                    {previewTheme.isPureImage
                      ? "Just Image (No Color)"
                      : `Blended with ${previewTheme.name}`}
                  </span>
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || disabled}
                className="inline-flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white/90 border border-[#CFE6EE] hover:bg-[#F4BE38] hover:border-[#F4BE38] text-[#172B3A] text-xs font-extrabold shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                <Upload size={15} className="text-[#0194B4]" />
                <span>{uploading ? "Uploading..." : "Add Background Image"}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#172B3A]">
              Theme Background Image
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || disabled}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#0194B4] text-[#01738D] hover:bg-[#F4BE38] hover:border-[#F4BE38] hover:text-black text-[10.5px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {previewTheme.resolvedImageUrl ? "Change" : "Upload"}
              </button>
              {previewTheme.resolvedImageUrl && (
                <button
                  type="button"
                  onClick={onRemoveImage}
                  disabled={disabled}
                  aria-label="Remove theme background image"
                  className="p-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>

          <div
            className="mt-2 grid grid-cols-2 gap-1.5"
            role="group"
            aria-label="Image background color mode"
          >
            <button
              type="button"
              onClick={() => onToggleImageMode?.(true)}
              data-testid="image-mode-with-color"
              aria-pressed={imageWithColor}
              disabled={disabled || uploading}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                imageWithColor
                  ? "bg-[#0194B4] border-[#0194B4] text-white"
                  : "bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0194B4]"
              }`}
            >
              With Color
            </button>
            <button
              type="button"
              onClick={() => onToggleImageMode?.(false)}
              data-testid="image-mode-just-image"
              aria-pressed={!imageWithColor}
              disabled={disabled || uploading}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                !imageWithColor
                  ? "bg-[#0194B4] border-[#0194B4] text-white"
                  : "bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0194B4]"
              }`}
            >
              Just Image
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

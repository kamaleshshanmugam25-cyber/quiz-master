import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Check,
  Lock,
  Palette,
  RotateCcw,
  X,
} from "lucide-react";
import { apiUrl } from "../config";
import { Page } from "./AdminPanel";
import { AnimatedSection } from "../components/MotionContainers";
import BackgroundPresetGrid from "../components/BackgroundPresetGrid";
import AdminPageHeader from "../components/AdminPageHeader";
import {
  BACKGROUND_PRESETS,
  DEFAULT_THEME_PAYLOAD,
  PURE_IMAGE_MODE,
  getThemeBackgroundStyle,
  getThemeOverlayStyle,
  persistAndBroadcastTheme,
  resolveBackgroundTheme,
} from "../backgroundThemes";

export default function AdminBackgroundDesign() {
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  const [draft, setDraft] = useState(DEFAULT_THEME_PAYLOAD);
  const [savedTheme, setSavedTheme] = useState(DEFAULT_THEME_PAYLOAD);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!token) {
      navigate("/admin-login");
      return;
    }

    let active = true;
    Promise.all([
      axios.get(apiUrl("api/quizsets/"), {
        headers: { Authorization: `Token ${token}` },
      }),
      axios.get(apiUrl("api/background-theme/")),
    ])
      .then(([, themeRes]) => {
        if (!active) return;
        const loaded = themeRes?.data?.theme_id
          ? themeRes.data
          : DEFAULT_THEME_PAYLOAD;
        setDraft(loaded);
        setSavedTheme(loaded);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          navigate("/admin-login");
        }
      });

    return () => {
      active = false;
    };
  }, [token, navigate]);

  const previewTheme = useMemo(() => resolveBackgroundTheme(draft), [draft]);
  const hasUnsavedChanges = useMemo(
    () =>
      draft.theme_id !== savedTheme.theme_id ||
      (draft.custom_gradient || "") !== (savedTheme.custom_gradient || "") ||
      (draft.custom_image_url || "") !== (savedTheme.custom_image_url || ""),
    [draft, savedTheme]
  );

  if (!token) {
    return null;
  }

  const saveThemePayload = async (payloadToSave, successMsg) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await axios.post(
        apiUrl("api/background-theme/"),
        payloadToSave,
        {
          headers: { Authorization: `Token ${token}` },
        }
      );
      const saved = persistAndBroadcastTheme(res.data || payloadToSave);
      setDraft(saved);
      setSavedTheme(saved);
      setFeedback({ ok: true, msg: successMsg });
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        navigate("/admin-login");
        return;
      }
      if (err?.response?.status === 404 || !err?.response) {
        const localSaved = persistAndBroadcastTheme(payloadToSave);
        setDraft(localSaved);
        setSavedTheme(localSaved);
        setFeedback({
          ok: true,
          msg: "Applied in this browser. Restart the backend server so other devices sync automatically.",
        });
        return;
      }
      setFeedback({
        ok: false,
        msg:
          err?.response?.data?.error ||
          "Unable to save background design. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const imageWithColor = draft.custom_gradient !== PURE_IMAGE_MODE;
  const activeModeGradient = imageWithColor ? "" : PURE_IMAGE_MODE;

  const handleSelectPreset = (presetId) => {
    const nextPayload = {
      theme_id: presetId,
      custom_gradient: activeModeGradient,
      custom_image_url: draft.custom_image_url || "",
    };
    setDraft(nextPayload);
    const presetName = BACKGROUND_PRESETS[presetId]?.name || presetId;
    saveThemePayload(
      nextPayload,
      `${presetName} applied! Podium and audience display screens updated.`
    );
  };

  const handleToggleImageMode = (useColor) => {
    const activeThemeId = draft.theme_id === "custom" ? "ocean-gold" : draft.theme_id;
    const activeThemeName = BACKGROUND_PRESETS[activeThemeId]?.name || "Theme";
    const nextPayload = {
      theme_id: activeThemeId,
      custom_gradient: useColor ? "" : PURE_IMAGE_MODE,
      custom_image_url: draft.custom_image_url || "",
    };
    setDraft(nextPayload);
    saveThemePayload(
      nextPayload,
      useColor
        ? `Image blended with ${activeThemeName} and applied!`
        : "Pure background image (without theme color) applied!"
    );
  };

  const handleThemeImageUpload = async (file) => {
    if (!file) return;
    setFeedback(null);
    setUploading(true);
    const activeThemeId = draft.theme_id === "custom" ? "ocean-gold" : draft.theme_id;
    const activeThemeName = BACKGROUND_PRESETS[activeThemeId]?.name || "Theme";

    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await axios.post(
        apiUrl("api/background-theme/upload/"),
        formData,
        {
          headers: {
            Authorization: `Token ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      if (res?.data?.url) {
        const nextPayload = {
          theme_id: activeThemeId,
          custom_gradient: activeModeGradient,
          custom_image_url: res.data.url,
        };
        setDraft(nextPayload);
        await saveThemePayload(
          nextPayload,
          imageWithColor
            ? `Background image blended with ${activeThemeName} and applied!`
            : "Background image (without theme color) applied!"
        );
      }
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        navigate("/admin-login");
        return;
      }
      if ((err?.response?.status === 404 || !err?.response) && file.size <= 1500000) {
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          if (!dataUrl) return;
          const nextPayload = {
            theme_id: activeThemeId,
            custom_gradient: activeModeGradient,
            custom_image_url: dataUrl,
          };
          setDraft(nextPayload);
          await saveThemePayload(
            nextPayload,
            imageWithColor
              ? `Background image blended with ${activeThemeName} in this browser.`
              : "Background image (without theme color) applied in this browser."
          );
        };
        reader.readAsDataURL(file);
        return;
      }
      setFeedback({
        ok: false,
        msg:
          err?.response?.data?.error ||
          "Could not upload image. Please use PNG, JPG, WEBP, or GIF up to 5 MB.",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveThemeImage = () => {
    const activeThemeId = draft.theme_id === "custom" ? "ocean-gold" : draft.theme_id;
    const activeThemeName = BACKGROUND_PRESETS[activeThemeId]?.name || "Theme";
    const nextPayload = {
      theme_id: activeThemeId,
      custom_gradient: "",
      custom_image_url: "",
    };
    setDraft(nextPayload);
    saveThemePayload(
      nextPayload,
      `Removed background image. ${activeThemeName} restored.`
    );
  };

  const handleApply = () => {
    saveThemePayload(
      {
        theme_id: draft.theme_id,
        custom_gradient: draft.custom_gradient || "",
        custom_image_url: draft.custom_image_url || "",
      },
      "Background applied! Podium and audience display screens updated."
    );
  };

  const handleReset = () => {
    saveThemePayload(
      DEFAULT_THEME_PAYLOAD,
      "Reset to default Ocean Teal & Gold background."
    );
  };

  return (
    <Page>
      <main className="flex-1 overflow-auto p-4 md:p-6 space-y-5 bg-[#F7FAFC]/50">
        {/* ─── Top Page Intro & Actions ─── */}
        <AdminPageHeader
          icon={<Palette size={18} />}
          title="Background Design"
          subtitle="Customize stage & podium themes for Final Standings and Audience Display"
        >
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#E6F7FA] border border-[#98E8DE] text-[11px] font-bold text-[#01738D]">
            <Lock size={12} />
            <span>Admin Only</span>
          </span>
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#CFE6EE] hover:bg-[#F4BE38] hover:border-[#F4BE38] text-[#172B3A] text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>Reset Default</span>
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={saving}
            className="qm-btn-teal inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Check size={14} />
            <span>{saving ? "Applying..." : "Apply Background"}</span>
          </button>
        </AdminPageHeader>
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between border ${
              feedback.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <span>{feedback.msg}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Presets & Custom Controls */}
          <div className="xl:col-span-7 min-w-0 space-y-5">
            <AnimatedSection className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E6F7FA] border border-[#0194B4]/25 flex items-center justify-center text-[#0194B4]">
                    <Palette size={18} />
                  </div>
                  <div>
                    <h1
                      className="font-black text-[#172B3A] leading-tight"
                      style={{ fontSize: "1.05rem" }}
                    >
                      Stage &amp; Podium Theme Presets
                    </h1>
                    <p className="text-xs font-medium text-[#475569]">
                      Choose an animated background for Final Standings &amp; Audience Display
                    </p>
                  </div>
                </div>
                {hasUnsavedChanges && (
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FFF6D9] border border-[#F4BE38] text-[#172B3A]">
                    Unsaved Preview
                  </span>
                )}
              </div>

              <BackgroundPresetGrid
                selectedThemeId={draft.theme_id}
                customImageUrl={draft.custom_image_url || ""}
                previewTheme={previewTheme}
                onSelectPreset={handleSelectPreset}
                onSelectImageFile={handleThemeImageUpload}
                onRemoveImage={handleRemoveThemeImage}
                imageWithColor={imageWithColor}
                onToggleImageMode={handleToggleImageMode}
                uploading={uploading}
                disabled={saving}
              />
            </AnimatedSection>
          </div>

          {/* Right: Live Podium Preview */}
          <AnimatedSection
            delay={0.12}
            className="xl:col-span-5 min-w-0 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-3 xl:sticky xl:top-6"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#172B3A]">
                Live Standings Preview
              </span>
              <span
                data-testid="preview-theme-name"
                className="text-[11px] font-mono font-bold text-[#01738D] bg-[#E6F7FA] px-2.5 py-0.5 rounded-full border border-[#98E8DE]"
              >
                {previewTheme.isPureImage ? "Just Image" : previewTheme.name}
              </span>
            </div>

            <div
              data-testid="background-live-preview"
              className="relative rounded-2xl overflow-hidden border border-[#CFE6EE] h-[340px] flex flex-col items-center justify-between p-5"
              style={getThemeBackgroundStyle(previewTheme, "page")}
            >
              {getThemeOverlayStyle(previewTheme) && (
                <div aria-hidden="true" style={getThemeOverlayStyle(previewTheme)} />
              )}
              {!previewTheme.isPureImage && (
                <>
                  {/* Mini animated ribbons */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-20 opacity-75 pointer-events-none"
                    style={{
                      background: `linear-gradient(180deg, transparent 0%, ${previewTheme.ribbonTealMid}44 55%, ${previewTheme.ribbonTealStart}88 100%)`,
                    }}
                  />
                  <div
                    className="absolute inset-x-0 bottom-7 h-1.5 opacity-85 pointer-events-none"
                    style={{
                      background: `linear-gradient(90deg, ${previewTheme.ribbonGold}, ${previewTheme.ribbonGoldMid}, ${previewTheme.ribbonGold})`,
                    }}
                  />
                </>
              )}

              <div className="relative z-10 text-center mt-1">
                <div
                  className="font-black text-lg tracking-tight"
                  style={{ color: previewTheme.headingColor }}
                >
                  Final{" "}
                  <span style={{ color: previewTheme.accentColor }}>
                    Standings
                  </span>
                </div>
                <div
                  className="text-[11px] font-semibold mt-0.5"
                  style={{ color: previewTheme.subtextColor }}
                >
                  Quiz Completed Successfully
                </div>
              </div>

              {/* Mini Podium Blocks */}
              <div className="relative z-10 flex items-end justify-center gap-3 w-full max-w-[290px]">
                {/* 2nd */}
                <div className="flex-1 flex flex-col items-center">
                  <span
                    className="text-[11px] font-extrabold mb-1"
                    style={{ color: previewTheme.headingColor }}
                  >
                    Alex
                  </span>
                  <div className="w-full h-16 rounded-t-xl bg-gradient-to-b from-slate-100 to-slate-400 border border-slate-400 flex items-center justify-center text-white font-black text-lg shadow">
                    2
                  </div>
                </div>
                {/* 1st */}
                <div className="flex-[1.15] flex flex-col items-center">
                  <span
                    className="text-xs font-black mb-1"
                    style={{ color: previewTheme.headingColor }}
                  >
                    Winner
                  </span>
                  <div className="w-full h-24 rounded-t-xl bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 border border-amber-600 flex items-center justify-center text-white font-black text-2xl shadow-md">
                    1
                  </div>
                </div>
                {/* 3rd */}
                <div className="flex-1 flex flex-col items-center">
                  <span
                    className="text-[11px] font-extrabold mb-1"
                    style={{ color: previewTheme.headingColor }}
                  >
                    Sam
                  </span>
                  <div className="w-full h-12 rounded-t-xl bg-gradient-to-b from-orange-200 to-amber-700 border border-amber-800 flex items-center justify-center text-white font-black text-base shadow">
                    3
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] font-medium text-[#64748B]">
              Changes saved here only appear in the admin console and automatically style the public{" "}
              <span className="font-bold text-[#172B3A]">Final Standings</span> &amp;{" "}
              <span className="font-bold text-[#172B3A]">Audience Display</span> pages.
            </p>
          </AnimatedSection>
        </div>
      </main>
    </Page>
  );
}

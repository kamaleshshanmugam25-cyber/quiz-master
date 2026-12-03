import React, { useRef } from "react";
import { Image as ImageIcon, RotateCcw, Upload } from "lucide-react";
import {
  DEFAULT_QUESTION_IMAGE_PATH,
  getDefaultQuestionImageSrc,
  isDefaultQuestionImage,
  readQuestionImageFile,
  resolveQuestionImageSrc,
} from "../utils/questionImage";

export default function QuestionImageField({
  image,
  onChange,
  onError,
  compact = false,
  inputId,
}) {
  const fileRef = useRef(null);
  const usingDefault = isDefaultQuestionImage(image);
  const previewSrc = resolveQuestionImageSrc(image);

  const handleFilePick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readQuestionImageFile(file);
      onChange?.(dataUrl);
    } catch (err) {
      onError?.(err.message || "Failed to load image.");
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/75 ${
        compact ? "p-2.5" : "p-3"
      }`}
      data-testid="question-image-field"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wide">
          <ImageIcon size={13} className="text-[#0194B4]" />
          <span>Question Image</span>
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            usingDefault
              ? "bg-[#E6F7FA] text-[#01738D] border-[#98E8DE]"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
        >
          {usingDefault ? "Default Image" : "Custom Image"}
        </span>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
        <div
          className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white flex-shrink-0 ${
            compact ? "h-14 w-24" : "h-16 w-28"
          }`}
        >
          <img
            src={previewSrc}
            alt={usingDefault ? "Default question visual" : "Uploaded question visual"}
            className="w-full h-full object-cover"
            onError={(e) => {
              const fallback = getDefaultQuestionImageSrc();
              if (e.currentTarget.src !== fallback) {
                e.currentTarget.src = fallback;
              }
            }}
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              id={inputId}
              data-testid={inputId || "question-image-input"}
              type="file"
              accept="image/*"
              onChange={handleFilePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#0194B4] bg-white hover:bg-[#E6F7FA] text-[#01738D] text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Upload size={12} />
              <span>{usingDefault ? "Upload Image" : "Change Image"}</span>
            </button>

            {!usingDefault && (
              <button
                type="button"
                onClick={() => onChange?.(DEFAULT_QUESTION_IMAGE_PATH)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <RotateCcw size={11} />
                <span>Use Default</span>
              </button>
            )}
          </div>
          <p className="text-[10.5px] text-slate-500 m-0 leading-snug">
            {usingDefault
              ? "Default Quiz Master image will be shown if you do not upload one."
              : "Custom image attached to this question."}
          </p>
        </div>
      </div>
    </div>
  );
}

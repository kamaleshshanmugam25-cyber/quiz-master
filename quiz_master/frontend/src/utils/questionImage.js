export const DEFAULT_QUESTION_IMAGE_PATH = "/default-question-image.svg";
export const MAX_QUESTION_IMAGE_BYTES = 5 * 1024 * 1024;

export function getDefaultQuestionImageSrc() {
  const base = process.env.PUBLIC_URL || "";
  return `${base}${DEFAULT_QUESTION_IMAGE_PATH}`;
}

export function isDefaultQuestionImage(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return true;
  return (
    trimmed === DEFAULT_QUESTION_IMAGE_PATH ||
    trimmed.endsWith(DEFAULT_QUESTION_IMAGE_PATH)
  );
}

export function resolveQuestionImageSrc(value) {
  if (isDefaultQuestionImage(value)) {
    return getDefaultQuestionImageSrc();
  }
  return String(value).trim();
}

export function normalizeQuestionImageForSave(value) {
  if (isDefaultQuestionImage(value)) {
    return DEFAULT_QUESTION_IMAGE_PATH;
  }
  return String(value).trim();
}

export function readQuestionImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("No image file selected."));
      return;
    }
    if (file.type && !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file (PNG, JPG, WEBP, SVG, or GIF)."));
      return;
    }
    if (file.size > MAX_QUESTION_IMAGE_BYTES) {
      reject(new Error("Image must be 5 MB or smaller."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string" && reader.result.trim()) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read selected image."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read selected image."));
    reader.readAsDataURL(file);
  });
}

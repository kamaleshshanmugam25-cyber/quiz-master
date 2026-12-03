import {
  DEFAULT_QUESTION_IMAGE_PATH,
  getDefaultQuestionImageSrc,
  isDefaultQuestionImage,
  normalizeQuestionImageForSave,
  readQuestionImageFile,
  resolveQuestionImageSrc,
} from "./questionImage";

describe("questionImage helpers", () => {
  test("treats null, empty, and default path as default image", () => {
    expect(isDefaultQuestionImage(null)).toBe(true);
    expect(isDefaultQuestionImage("")).toBe(true);
    expect(isDefaultQuestionImage("   ")).toBe(true);
    expect(isDefaultQuestionImage(DEFAULT_QUESTION_IMAGE_PATH)).toBe(true);
    expect(isDefaultQuestionImage("data:image/png;base64,AAA")).toBe(false);
  });

  test("resolves and normalizes default and custom images", () => {
    expect(resolveQuestionImageSrc(null)).toBe(getDefaultQuestionImageSrc());
    expect(resolveQuestionImageSrc("")).toBe(getDefaultQuestionImageSrc());
    expect(resolveQuestionImageSrc("https://cdn.example.com/q.png")).toBe(
      "https://cdn.example.com/q.png"
    );

    expect(normalizeQuestionImageForSave(undefined)).toBe(
      DEFAULT_QUESTION_IMAGE_PATH
    );
    expect(normalizeQuestionImageForSave("data:image/png;base64,XYZ")).toBe(
      "data:image/png;base64,XYZ"
    );
  });

  test("validates file type and reads image files cleanly", async () => {
    const invalidFile = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(readQuestionImageFile(invalidFile)).rejects.toThrow(
      /valid image file/i
    );

    const pngFile = new File(["pngbytes"], "sky.png", { type: "image/png" });
    const result = await readQuestionImageFile(pngFile);
    expect(result).toMatch(/^data:image\/png;base64,/);
  });
});

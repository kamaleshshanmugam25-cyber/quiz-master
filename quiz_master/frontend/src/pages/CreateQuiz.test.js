import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import CreateQuiz from "./CreateQuiz";
import { DEFAULT_QUESTION_IMAGE_PATH } from "../utils/questionImage";

jest.mock(
  "react-router-dom",
  () => {
    const { TextEncoder, TextDecoder } = require("util");
    if (!global.TextEncoder) global.TextEncoder = TextEncoder;
    if (!global.TextDecoder) global.TextDecoder = TextDecoder;
    return require("react-router/dist/development/index.js");
  },
  { virtual: true }
);

jest.mock("axios", () => ({
  post: jest.fn(() => Promise.resolve({ data: { id: 1 } })),
}));

jest.mock("./AdminPanel", () => ({
  Page: ({ children }) => <div>{children}</div>,
  Header: ({ title, children }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

jest.mock("../components/MotionContainers", () => ({
  AnimatedCard: ({ children, className }) => <div className={className}>{children}</div>,
  AnimatedModal: ({ children }) => <div>{children}</div>,
  AnimatedSection: ({ children, className }) => <section className={className}>{children}</section>,
}));

jest.mock("jspdf", () => ({
  jsPDF: function MockJsPDF() {
    this.setFontSize = jest.fn();
    this.text = jest.fn();
    this.splitTextToSize = jest.fn(() => []);
    this.save = jest.fn();
  },
}));

describe("CreateQuiz question images", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("authToken", "test-token");
    jest.clearAllMocks();
  });

  test("shows default image when unuploaded, allows uploading custom image, and saves both properly", async () => {
    render(
      <MemoryRouter>
        <CreateQuiz />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText("Quiz Title *"), {
      target: { value: "Visual Quiz" },
    });

    fireEvent.click(screen.getByText("+ Add Blank Question"));

    expect(screen.getByText("Default Image")).toBeInTheDocument();
    const previewImg = screen.getByAltText("Default question visual");
    expect(previewImg.getAttribute("src")).toContain(DEFAULT_QUESTION_IMAGE_PATH);

    // Fill Q1 prompt + options and upload custom image for Q1
    const prompts = screen.getAllByPlaceholderText(/ratio of operating income/i);
    fireEvent.change(prompts[0], { target: { value: "Question with custom image" } });
    fireEvent.change(screen.getByPlaceholderText("Option 1..."), { target: { value: "Alpha" } });
    fireEvent.change(screen.getByPlaceholderText("Option 2..."), { target: { value: "Beta" } });
    fireEvent.change(screen.getByPlaceholderText("Option 3..."), { target: { value: "Gamma" } });
    fireEvent.change(screen.getByPlaceholderText("Option 4..."), { target: { value: "Delta" } });

    const originalFileReader = global.FileReader;
    global.FileReader = class MockFileReader {
      readAsDataURL() {
        this.result = "data:image/png;base64,CUSTOMDATA";
        if (this.onload) this.onload();
      }
    };

    try {
      const fileInput = screen.getByTestId("create-quiz-q-image-0");
      const file = new File(["abc"], "custom.png", { type: "image/png" });
      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(screen.getByText("Custom Image")).toBeInTheDocument();
      });

      // Add Q2 without uploading an image so it uses the default image
      fireEvent.click(screen.getByText("+ Add Another Question"));
      const allPrompts = screen.getAllByPlaceholderText(/ratio of operating income/i);
      fireEvent.change(allPrompts[1], { target: { value: "Question with default image" } });

      const opt1 = screen.getAllByPlaceholderText("Option 1...");
      const opt2 = screen.getAllByPlaceholderText("Option 2...");
      const opt3 = screen.getAllByPlaceholderText("Option 3...");
      const opt4 = screen.getAllByPlaceholderText("Option 4...");
      fireEvent.change(opt1[1], { target: { value: "One" } });
      fireEvent.change(opt2[1], { target: { value: "Two" } });
      fireEvent.change(opt3[1], { target: { value: "Three" } });
      fireEvent.change(opt4[1], { target: { value: "Four" } });

      fireEvent.click(screen.getByText("Save & Publish Quiz"));

      await waitFor(() => {
        expect(axios.post).toHaveBeenCalledTimes(1);
      });

      const [, postedPayload] = axios.post.mock.calls[0];
      expect(postedPayload.questions[0].image).toBe("data:image/png;base64,CUSTOMDATA");
      expect(postedPayload.questions[1].image).toBe(DEFAULT_QUESTION_IMAGE_PATH);
    } finally {
      global.FileReader = originalFileReader;
    }
  });

  test("generates questions via AI modal for a given topic and requested count", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        title: "Python Quiz",
        topic: "Python",
        count: 3,
        source: "built-in-ai",
        questions: [
          {
            text: "Which keyword defines a function in Python?",
            timer_seconds: 20,
            image: DEFAULT_QUESTION_IMAGE_PATH,
            choices: [
              { text: "def", is_correct: true },
              { text: "func", is_correct: false },
              { text: "define", is_correct: false },
              { text: "lambda_fn", is_correct: false },
            ],
          },
          {
            text: "Which Python type is immutable?",
            timer_seconds: 20,
            image: DEFAULT_QUESTION_IMAGE_PATH,
            choices: [
              { text: "tuple", is_correct: true },
              { text: "list", is_correct: false },
              { text: "set", is_correct: false },
              { text: "dict", is_correct: false },
            ],
          },
          {
            text: "Which symbol begins a Python comment?",
            timer_seconds: 20,
            image: DEFAULT_QUESTION_IMAGE_PATH,
            choices: [
              { text: "#", is_correct: true },
              { text: "//", is_correct: false },
              { text: "--", is_correct: false },
              { text: "/*", is_correct: false },
            ],
          },
        ],
      },
    });

    render(
      <MemoryRouter>
        <CreateQuiz />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId("empty-ai-generate-btn"));
    expect(screen.getByTestId("ai-generate-modal")).toBeInTheDocument();

    // Validation when topic is blank
    fireEvent.click(screen.getByTestId("ai-submit-btn"));
    expect(screen.getByRole("alert")).toHaveTextContent(/enter a quiz topic/i);
    expect(axios.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId("ai-topic-input"), {
      target: { value: "Python" },
    });
    fireEvent.change(screen.getByTestId("ai-count-input"), {
      target: { value: "3" },
    });

    fireEvent.click(screen.getByTestId("ai-submit-btn"));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    const [endpoint, body] = axios.post.mock.calls[0];
    expect(endpoint).toContain("/api/quiz/ai-generate/");
    expect(body).toEqual(
      expect.objectContaining({
        topic: "Python",
        count: 3,
      })
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Quiz Title *")).toHaveValue("Python Quiz");
    });
    expect(screen.getByDisplayValue("Which keyword defines a function in Python?")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Which Python type is immutable?")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Which symbol begins a Python comment?")).toBeInTheDocument();
    expect(screen.getAllByText("Default Image")).toHaveLength(3);
  });
});

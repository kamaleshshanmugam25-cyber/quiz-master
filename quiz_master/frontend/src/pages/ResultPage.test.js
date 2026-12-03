import React from "react";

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
  get: jest.fn(),
}));

jest.mock("react-confetti", () => () => <div data-testid="mock-confetti" />);

import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import ResultPage from "./ResultPage";

const SAMPLE_PARTICIPANTS = [
  { id: 1, username: "gopi", score: 928, avatar_id: 0, correct_answers: 9, total_questions: 10, total_response_time: 21000 },
  { id: 2, username: "edd", score: 861, avatar_id: 1, correct_answers: 8, total_questions: 10, total_response_time: 24000 },
  { id: 3, username: "deed", score: 785, avatar_id: 2, correct_answers: 7, total_questions: 10, total_response_time: 28000 },
  { id: 4, username: "alex", score: 640, avatar_id: 3, correct_answers: 6, total_questions: 10, total_response_time: 31000 },
  { id: 5, username: "sam", score: 510, avatar_id: 4, correct_answers: 5, total_questions: 10, total_response_time: 35000 },
  { id: 6, username: "mia", score: 420, avatar_id: 5, correct_answers: 4, total_questions: 10, total_response_time: 38000 },
  { id: 7, username: "leo", score: 310, avatar_id: 6, correct_answers: 3, total_questions: 10, total_response_time: 40000 },
  { id: 8, username: "nina", score: 250, avatar_id: 7, correct_answers: 2, total_questions: 10, total_response_time: 42000 },
];

const SAMPLE_REVIEW = [
  {
    question_number: 1,
    question_text: "What color is the sky on a sunny day?",
    selected_choice_id: 1,
    selected_choice_text: "Blue",
    correct_choice_text: "Blue",
    is_correct: true,
  },
  {
    question_number: 2,
    question_text: "What do cows drink?",
    selected_choice_id: 2,
    selected_choice_text: "Water",
    correct_choice_text: "Water",
    is_correct: true,
  },
  {
    question_number: 3,
    question_text: "What do you call a baby cat?",
    selected_choice_id: 3,
    selected_choice_text: "Kitten",
    correct_choice_text: "Kitten",
    is_correct: true,
  },
  {
    question_number: 4,
    question_text: "What goes up but never comes down?",
    selected_choice_id: null,
    selected_choice_text: null,
    correct_choice_text: "Age",
    is_correct: false,
  },
  {
    question_number: 5,
    question_text: "Which planet is closest to the Sun?",
    selected_choice_id: 5,
    selected_choice_text: "Mercury",
    correct_choice_text: "Mercury",
    is_correct: true,
  },
];

describe("ResultPage centered player spotlight & balance list", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1024,
    });
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    });
    global.WebSocket = jest.fn(() => ({
      readyState: 1,
      close: jest.fn(),
      onopen: null,
      onmessage: null,
      onclose: null,
    }));
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;
  });

  test("shows 4th-place current player in centered container and remaining ranks in list below", async () => {
    localStorage.setItem("joined_token_586669", "token-123");
    sessionStorage.setItem("playerName_586669", "alex");

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({ data: SAMPLE_PARTICIPANTS });
      }
      if (url.includes("/my-answers/")) {
        return Promise.resolve({ data: SAMPLE_REVIEW });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/result/586669"]}>
        <Routes>
          <Route path="/result/:sessionCode" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    const spotlight = await screen.findByTestId("player-spotlight-card");
    const balanceList = await screen.findByTestId("balance-players-list");

    expect(within(spotlight).getByText(/4TH PLACE · YOU/i)).toBeInTheDocument();
    expect(within(spotlight).getByText("alex")).toBeInTheDocument();
    expect(within(spotlight).getByText("640 pts")).toBeInTheDocument();
    expect(within(spotlight).getByText("#4")).toBeInTheDocument();
    expect(within(spotlight).queryByText("SCORE")).not.toBeInTheDocument();

    // Desktop split matches 6 remaining players initially and hides extras behind one-way "See More" (no "Show Top 4")
    expect(within(balanceList).getByText("#1")).toBeInTheDocument();
    expect(within(balanceList).getByText("gopi")).toBeInTheDocument();
    expect(within(balanceList).getByText("#2")).toBeInTheDocument();
    expect(within(balanceList).getByText("edd")).toBeInTheDocument();
    expect(within(balanceList).getByText("#3")).toBeInTheDocument();
    expect(within(balanceList).getByText("deed")).toBeInTheDocument();
    expect(within(balanceList).getByText("#5")).toBeInTheDocument();
    expect(within(balanceList).getByText("sam")).toBeInTheDocument();
    expect(within(balanceList).getByText("#6")).toBeInTheDocument();
    expect(within(balanceList).getByText("mia")).toBeInTheDocument();
    expect(within(balanceList).getByText("#7")).toBeInTheDocument();
    expect(within(balanceList).getByText("leo")).toBeInTheDocument();
    expect(within(balanceList).queryByText("alex")).not.toBeInTheDocument();
    expect(within(balanceList).queryByText("nina")).not.toBeInTheDocument();

    // Clicking "See 1 More" reveals rank #8 without rendering a "Show Top 4" button
    const expandBtn = within(balanceList).getByRole("button", { name: /See 1 More/i });
    fireEvent.click(expandBtn);
    expect(within(balanceList).getByText("#8")).toBeInTheDocument();
    expect(within(balanceList).getByText("nina")).toBeInTheDocument();
    expect(within(balanceList).queryByRole("button", { name: /Show Top 4/i })).not.toBeInTheDocument();

    // Verify equal 2-column stretched split grid places Leaderboard (left) and Question Review (right) side-by-side
    const splitGrid = screen.getByTestId("desktop-split-grid");
    expect(splitGrid.style.display).toBe("grid");
    expect(splitGrid.style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))");
    expect(splitGrid.style.alignItems).toBe("stretch");

    const reviewHeading = screen.getByText(/Your Question Review \(5\)/i);
    const reviewBox = screen.getByTestId("question-review-box");
    expect(
      spotlight.compareDocumentPosition(balanceList) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      balanceList.compareDocumentPosition(reviewHeading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Initially shows first 4 questions on desktop split and reveals Q5 via one-way "See 1 More"
    expect(within(reviewBox).getByText("What color is the sky on a sunny day?")).toBeInTheDocument();
    expect(within(reviewBox).getByText("What goes up but never comes down?")).toBeInTheDocument();
    expect(within(reviewBox).queryByText("Which planet is closest to the Sun?")).not.toBeInTheDocument();

    fireEvent.click(within(reviewBox).getByRole("button", { name: /See 1 More/i }));
    expect(within(reviewBox).getByText("Which planet is closest to the Sun?")).toBeInTheDocument();
    expect(within(reviewBox).queryByRole("button", { name: /Show Top/i })).not.toBeInTheDocument();
  });

  test("shows 1st-place player in centered container and remaining players below with confetti", async () => {
    localStorage.setItem("joined_token_586669", "token-123");
    sessionStorage.setItem("playerName_586669", "gopi");

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({ data: SAMPLE_PARTICIPANTS.slice(0, 3) });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/result/586669"]}>
        <Routes>
          <Route path="/result/:sessionCode" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    const spotlight = await screen.findByTestId("player-spotlight-card");
    const balanceList = await screen.findByTestId("balance-players-list");

    expect(within(spotlight).getByText(/1ST PLACE · YOU/i)).toBeInTheDocument();
    expect(within(spotlight).getByText("gopi")).toBeInTheDocument();
    expect(within(balanceList).getByText("edd")).toBeInTheDocument();
    expect(within(balanceList).getByText("deed")).toBeInTheDocument();
    expect(within(balanceList).queryByText("gopi")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("mock-confetti")).toBeInTheDocument();
    });
  });

  test("omits balance list when current player is the only participant", async () => {
    localStorage.setItem("joined_token_586669", "token-123");
    sessionStorage.setItem("playerName_586669", "gopi");

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({ data: [SAMPLE_PARTICIPANTS[0]] });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/result/586669"]}>
        <Routes>
          <Route path="/result/:sessionCode" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    const spotlight = await screen.findByTestId("player-spotlight-card");
    expect(within(spotlight).getByText(/1ST PLACE · YOU/i)).toBeInTheDocument();
    expect(screen.queryByTestId("balance-players-list")).not.toBeInTheDocument();
  });

  test("on mobile hides Question Review behind View Question and Answer button and swaps out Leaderboard when pressed", async () => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 393,
    });
    localStorage.setItem("joined_token_586669", "token-123");
    sessionStorage.setItem("playerName_586669", "alex");

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({ data: SAMPLE_PARTICIPANTS.slice(0, 4) });
      }
      if (url.includes("/my-answers/")) {
        return Promise.resolve({ data: SAMPLE_REVIEW });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/result/586669"]}>
        <Routes>
          <Route path="/result/:sessionCode" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByTestId("player-spotlight-card");
    expect(screen.getByTestId("balance-players-list")).toBeInTheDocument();
    expect(screen.queryByTestId("question-review-box")).not.toBeInTheDocument();

    const viewBtn = screen.getByTestId("mobile-view-review-btn");
    expect(viewBtn).toHaveTextContent(/View Question and Answer/i);
    fireEvent.click(viewBtn);

    await waitFor(() => {
      expect(screen.queryByTestId("balance-players-list")).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId("question-review-box")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("mobile-back-leaderboard-btn"));
    await waitFor(() => {
      expect(screen.queryByTestId("question-review-box")).not.toBeInTheDocument();
    });
    expect(await screen.findByTestId("balance-players-list")).toBeInTheDocument();
  });

  test("applies player's chosen background theme and lets player change it from ResultPage", async () => {
    localStorage.setItem("joined_token_586669", "token-123");
    sessionStorage.setItem("playerName_586669", "gopi");
    localStorage.setItem(
      "quiz_player_background_theme_payload",
      JSON.stringify({ theme_id: "emerald-arena", custom_gradient: "", custom_image_url: "" })
    );

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({ data: SAMPLE_PARTICIPANTS.slice(0, 2) });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={["/result/586669"]}>
        <Routes>
          <Route path="/result/:sessionCode" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    const root = await screen.findByTestId("result-page-root");
    expect(root).toHaveAttribute("data-theme-id", "emerald-arena");

    fireEvent.click(screen.getByTestId("result-background-design-btn"));
    expect(await screen.findByTestId("player-background-modal")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-card-royal-sunset"));
    await waitFor(() => {
      expect(screen.getByTestId("result-page-root")).toHaveAttribute(
        "data-theme-id",
        "royal-sunset"
      );
    });
  });
});

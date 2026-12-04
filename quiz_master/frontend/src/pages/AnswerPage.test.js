import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import { ProfileProvider } from "../context/ProfileContext";
import AnswerPage from "./AnswerPage";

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
  post: jest.fn(),
}));

jest.mock("framer-motion", () => {
  const actual = jest.requireActual("framer-motion");
  return {
    ...actual,
    AnimatePresence: ({ children }) => <>{children}</>,
    useReducedMotion: () => false,
    motion: {
      div: ({ children, ...rest }) => {
        const {
          initial,
          animate,
          exit,
          transition,
          whileHover,
          whileTap,
          ...domProps
        } = rest;
        return <div {...domProps}>{children}</div>;
      },
    },
  };
});

describe("AnswerPage synchronized countdown recovery & Q1 transition", () => {
  let latestSocket = null;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();

    sessionStorage.setItem("sessionId", "909090");
    sessionStorage.setItem("playerName", "Alex");
    sessionStorage.setItem("playerName_909090", "Alex");
    sessionStorage.setItem("selectedAvatar", "0");
    localStorage.setItem("joined_token_909090", "tok-909090");

    latestSocket = null;
    global.WebSocket = jest.fn(() => {
      latestSocket = {
        readyState: 1,
        send: jest.fn(),
        close: jest.fn(),
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
      };
      return latestSocket;
    });
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;

    axios.get.mockImplementation((url) => {
      if (url.includes("/session/909090/") && !url.includes("participants")) {
        return Promise.resolve({
          data: {
            code: "909090",
            started: true,
            state: "starting",
            game_start: {
              type: "game_start",
              game_pin: "909090",
              topic: "Python Fundamentals",
              countdown: 5,
              question_id: 101,
              status: "starting",
              started_at_ms: Date.now() - 2600,
              server_time_ms: Date.now(),
              countdown_ms: 5000,
              go_ms: 650,
              countdown_remaining_ms: 2400,
              total_remaining_ms: 3050,
            },
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test("recovers countdown mid-way on reconnect and transitions smoothly into Question 1", async () => {
    render(
      <ProfileProvider>
        <MemoryRouter initialEntries={["/answer/909090"]}>
          <Routes>
            <Route path="/answer/:sessionCode" element={<AnswerPage />} />
          </Routes>
        </MemoryRouter>
      </ProfileProvider>
    );

    const countdownEl = await screen.findByTestId("game-start-countdown");
    expect(countdownEl).toBeInTheDocument();
    expect(screen.getByTestId("countdown-topic-title")).toHaveTextContent(
      "Python Fundamentals"
    );
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    await waitFor(() => {
      expect(latestSocket && latestSocket.onmessage).toBeTruthy();
    });

    act(() => {
      latestSocket.onmessage({
        data: JSON.stringify({
          type: "question",
          expires_in: 20,
          question_index: 0,
          question: {
            id: 101,
            order: 1,
            text: "Which keyword defines a function in Python?",
            timer_seconds: 20,
            choices: [
              { id: 1, text: "def" },
              { id: 2, text: "func" },
            ],
          },
        }),
      });
    });

    expect(
      await screen.findByText("Which keyword defines a function in Python?")
    ).toBeInTheDocument();
    expect(screen.getByText(/Question 1/i)).toBeInTheDocument();
    // Without an admin-uploaded image, no image should be displayed on the live player question card
    expect(screen.queryByTestId("player-question-image")).not.toBeInTheDocument();

    // When admin adds an image live (or a question has one), it displays centered
    act(() => {
      latestSocket.onmessage({
        data: JSON.stringify({
          type: "question_image_update",
          question_id: 101,
          image: "data:image/png;base64,CUSTOMQIMG",
        }),
      });
    });

    const qImg = await screen.findByTestId("player-question-image");
    expect(qImg.getAttribute("src")).toBe("data:image/png;base64,CUSTOMQIMG");
    expect(screen.getByTestId("player-question-image-wrapper")).toHaveStyle({
      display: "flex",
      justifyContent: "center",
    });
    expect(qImg).toHaveStyle({
      margin: "0 auto",
    });

    fireEvent.click(screen.getByText("def"));
    expect(latestSocket.send).toHaveBeenCalledWith(
      expect.stringContaining('"action":"answer"')
    );
  });

  test("keeps WebSocket active across React StrictMode remount and shows 5s countdown on game_start", async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes("/session/909090/") && !url.includes("participants")) {
        return Promise.resolve({
          data: {
            code: "909090",
            started: true,
            state: "waiting",
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <React.StrictMode>
        <ProfileProvider>
          <MemoryRouter initialEntries={["/answer/909090"]}>
            <Routes>
              <Route path="/answer/:sessionCode" element={<AnswerPage />} />
            </Routes>
          </MemoryRouter>
        </ProfileProvider>
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(global.WebSocket).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(latestSocket && latestSocket.onmessage).toBeTruthy();
    });

    act(() => {
      latestSocket.onmessage({
        data: JSON.stringify({
          type: "game_start",
          game_pin: "909090",
          topic: "Hold To Broadcast Quiz",
          countdown: 5,
          question_id: 101,
          status: "starting",
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 4900,
          total_remaining_ms: 5550,
        }),
      });
    });

    expect(await screen.findByTestId("game-start-countdown")).toBeInTheDocument();
    expect(screen.getByTestId("countdown-topic-title")).toHaveTextContent(
      "Hold To Broadcast Quiz"
    );
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("5");
  });
});

import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import AudienceDisplay from "./AudienceDisplay";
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
  get: jest.fn(),
}));

jest.mock("react-qrcode-logo", () => ({
  QRCode: ({ value }) => <div data-testid="mock-qr" data-value={value} />,
}));

describe("AudienceDisplay Live Radar Arena", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();

    global.WebSocket = jest.fn(() => ({
      readyState: 1,
      send: jest.fn(),
      close: jest.fn(),
      onopen: null,
      onmessage: null,
      onclose: null,
    }));
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({
          data: [{ id: 1, username: "Alex", avatar_id: 0 }],
        });
      }
      if (url.includes("/session/")) {
        return Promise.resolve({
          data: { code: "707877", started: false, finished: false },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  test("renders classic 5-ring radar with animated outer ambient background in lobby phase", async () => {
    render(
      <MemoryRouter initialEntries={["/audience/707877"]}>
        <Routes>
          <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/LIVE RADAR ARENA/i)).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Players/i)).toBeInTheDocument();

    expect(screen.getAllByTestId("radar-ring")).toHaveLength(5);
    expect(screen.getByTestId("radar-sweep-cone")).toBeInTheDocument();
    expect(screen.getByTestId("radar-sweep-line")).toBeInTheDocument();
    expect(screen.getByTestId("radar-ambient-bg")).toBeInTheDocument();
    expect(screen.queryByTestId("radar-backdrop")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Alex")).toBeInTheDocument();
    });
  });

  test("hides image when admin did not upload one and shows it when admin adds an image", async () => {
    let createdSocket = null;
    global.WebSocket = jest.fn(() => {
      createdSocket = {
        readyState: 1,
        send: jest.fn(),
        close: jest.fn(),
        onopen: null,
        onmessage: null,
        onclose: null,
      };
      return createdSocket;
    });
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;

    render(
      <MemoryRouter initialEntries={["/audience/707877"]}>
        <Routes>
          <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(createdSocket && createdSocket.onmessage).toBeTruthy();
    });

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "question",
          expires_in: 20,
          question: {
            id: 42,
            text: "What color is the sky on a sunny day?",
            image: DEFAULT_QUESTION_IMAGE_PATH,
            choices: [
              { id: 1, text: "Red" },
              { id: 2, text: "Blue" },
            ],
          },
        }),
      });
    });

    expect(await screen.findByText("What color is the sky on a sunny day?")).toBeInTheDocument();
    expect(screen.queryByTestId("live-question-image")).not.toBeInTheDocument();

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "question_image_update",
          question_id: 42,
          image: "data:image/png;base64,SUNNYSKY",
        }),
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId("live-question-image").getAttribute("src")).toBe(
        "data:image/png;base64,SUNNYSKY"
      );
    });
  });

  test("removes COPY PIN button and copies PIN when clicking the GAME PIN itself", async () => {
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <MemoryRouter initialEntries={["/audience/707877"]}>
        <Routes>
          <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText(/COPY PIN/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Alex")).toBeInTheDocument();
    });

    const pinButton = screen.getByTestId("game-pin-copy-btn");
    expect(pinButton).toHaveTextContent("707877");

    fireEvent.click(within(pinButton).getByText("707877"));

    expect(writeText).toHaveBeenCalledWith("707877");
    expect(screen.getByText("COPIED!")).toBeInTheDocument();
  });

  test("renders synchronized GameStartCountdown on game_start and transitions to Question 1", async () => {
    let createdSocket = null;
    global.WebSocket = jest.fn(() => {
      createdSocket = {
        readyState: 1,
        send: jest.fn(),
        close: jest.fn(),
        onopen: null,
        onmessage: null,
        onclose: null,
      };
      return createdSocket;
    });
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;

    render(
      <MemoryRouter initialEntries={["/audience/707877"]}>
        <Routes>
          <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(createdSocket && createdSocket.onmessage).toBeTruthy();
    });

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "game_start",
          game_pin: "707877",
          topic: "Python Fundamentals",
          countdown: 5,
          question_id: 42,
          status: "starting",
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 4800,
          total_remaining_ms: 5450,
        }),
      });
    });

    expect(await screen.findByTestId("game-start-countdown")).toBeInTheDocument();
    expect(screen.getByTestId("countdown-topic-title")).toHaveTextContent(
      "Python Fundamentals"
    );
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("5");

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "question",
          expires_in: 20,
          question: {
            id: 42,
            order: 1,
            text: "What does len('quiz') return?",
            choices: [
              { id: 1, text: "4" },
              { id: 2, text: "3" },
            ],
          },
        }),
      });
    });

    expect(
      await screen.findByText("What does len('quiz') return?")
    ).toBeInTheDocument();
    expect(screen.queryByTestId("game-start-countdown")).not.toBeInTheDocument();
  });

  test("shows 3->2->1 final podium cleanly after quiz_ended even when finalResults update asynchronously", async () => {
    jest.useFakeTimers();
    try {
      let createdSocket = null;
      global.WebSocket = jest.fn(() => {
        createdSocket = {
          readyState: 1,
          send: jest.fn(),
          close: jest.fn(),
          onopen: null,
          onmessage: null,
          onclose: null,
        };
        return createdSocket;
      });
      global.WebSocket.OPEN = 1;
      global.WebSocket.CONNECTING = 0;

      axios.get.mockImplementation((url) => {
        if (url.includes("/participants/")) {
          return Promise.resolve({
            data: [{ id: 1, username: "knkn", score: 1734, avatar_id: 0 }],
          });
        }
        if (url.includes("/session/")) {
          return Promise.resolve({
            data: { code: "707877", started: true, finished: false },
          });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <MemoryRouter initialEntries={["/audience/707877"]}>
          <Routes>
            <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(createdSocket && createdSocket.onmessage).toBeTruthy();
      });

      act(() => {
        createdSocket.onmessage({ data: JSON.stringify({ type: "quiz_ended" }) });
      });

      await act(async () => {
        jest.advanceTimersByTime(150);
      });

      expect(await screen.findByTestId("podium-col-1")).toBeInTheDocument();
      expect(screen.getByTestId("podium-col-1")).toHaveTextContent("knkn");
      expect(screen.getByTestId("podium-zoom-halo-1")).toBeInTheDocument();
      expect(screen.getByTestId("podium-replay-btn")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Join Another Session/i })).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});

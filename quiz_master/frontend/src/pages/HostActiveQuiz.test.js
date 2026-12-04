import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import HostActiveQuiz from "./HostActiveQuiz";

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

describe("HostActiveQuiz two-step Start Game -> Hold -> Broadcast -> 5s Countdown flow", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("authToken", "host-token");
    jest.clearAllMocks();

    global.WebSocket = jest.fn(() => ({
      readyState: 1,
      send: jest.fn(),
      close: jest.fn(),
      onopen: null,
      onmessage: null,
      onerror: null,
      onclose: null,
    }));
    global.WebSocket.OPEN = 1;
    global.WebSocket.CONNECTING = 0;

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({
          data: [{ id: 1, username: "Alice", avatar_id: 0, score: 0 }],
        });
      }
      return Promise.resolve({
        data: {
          code: "555111",
          started: false,
          finished: false,
          state: "waiting",
          quiz_sets: [
            {
              quiz_set: {
                id: 9,
                title: "Python Basics",
                questions: [
                  {
                    id: 77,
                    text: "What is len('abc')?",
                    timer_seconds: 20,
                    choices: [
                      { id: 1, text: "3", is_correct: true },
                      { id: 2, text: "2", is_correct: false },
                    ],
                  },
                ],
              },
            },
          ],
        },
      });
    });

    axios.post.mockImplementation((url) => {
      if (url.includes("/broadcast/")) {
        return Promise.resolve({
          data: {
            code: "555111",
            started: true,
            state: "starting",
            game_start: {
              type: "game_start",
              game_pin: "555111",
              topic: "Python Basics",
              countdown: 5,
              question_id: 77,
              status: "starting",
              started_at_ms: Date.now(),
              server_time_ms: Date.now(),
              countdown_ms: 5000,
              go_ms: 650,
              countdown_remaining_ms: 5000,
              total_remaining_ms: 5650,
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          code: "555111",
          started: true,
          state: "waiting",
          game_start: null,
        },
      });
    });
  });

  test("Start Game moves from Lobby to Hold (no Broadcast in Lobby), then Broadcast in Hold starts 5s countdown", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/active/555111"]}>
        <Routes>
          <Route path="/admin/active/:sessionCode" element={<HostActiveQuiz />} />
        </Routes>
      </MemoryRouter>
    );

    // Step 1: Lobby has Start Game, and Broadcast is NOT in the Lobby area
    const startBtn = await screen.findByTestId("host-start-game-btn");
    expect(startBtn).toHaveTextContent("Start Game");
    expect(screen.queryByTestId("host-broadcast-btn")).not.toBeInTheDocument();

    fireEvent.click(startBtn);

    // Enters Hold screen ("Question 1 on Hold") — countdown has NOT started yet
    const holdPanel = await screen.findByTestId("host-hold-panel");
    expect(holdPanel).toBeInTheDocument();
    expect(screen.getByText("Question 1 on Hold")).toBeInTheDocument();
    expect(screen.queryByTestId("host-starting-banner")).not.toBeInTheDocument();

    // Step 2: Broadcast button appears in the Hold screen and starts 5s countdown when clicked
    const broadcastBtn = within(holdPanel).getByTestId("host-broadcast-btn");
    expect(broadcastBtn).toHaveTextContent("Broadcast");

    fireEvent.click(broadcastBtn);
    fireEvent.click(broadcastBtn);

    await waitFor(() => {
      expect(screen.getByTestId("host-starting-banner")).toBeInTheDocument();
    });

    const startingBanner = screen.getByTestId("host-starting-banner");
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(axios.post).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/session/555111/start/"),
      {},
      expect.any(Object)
    );
    expect(axios.post).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/session/555111/broadcast/"),
      {},
      expect.any(Object)
    );
    expect(within(startingBanner).getByText("Python Basics")).toBeInTheDocument();
    expect(screen.getByTestId("host-countdown-beat")).toHaveTextContent("5");
    expect(startingBanner).toHaveStyle({ background: "#0194B4" });
  });
});

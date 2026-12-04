import React from "react";
import { fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import { ProfileProvider } from "../context/ProfileContext";
import Lobby from "./Lobby";
import {
  PLAYER_THEME_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from "../backgroundThemes";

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
        const { initial, animate, exit, transition, whileHover, whileTap, ...domProps } = rest;
        return <div {...domProps}>{children}</div>;
      },
    },
  };
});

function renderLobby(code = "827949") {
  return render(
    <ProfileProvider>
      <MemoryRouter initialEntries={[`/lobby/${code}`]}>
        <Routes>
          <Route path="/lobby/:sessionCode" element={<Lobby />} />
          <Route path="/answer/:sessionCode" element={<div data-testid="answer-page-route">Answer Route</div>} />
          <Route path="/join/details" element={<div>Join Details</div>} />
        </Routes>
      </MemoryRouter>
    </ProfileProvider>
  );
}

describe("Player Lobby Background Design", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();

    sessionStorage.setItem("playerName_827949", "kml");
    localStorage.setItem("joined_token_827949", "player-token-827949");

    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
      clearRect: jest.fn(),
      save: jest.fn(),
      translate: jest.fn(),
      rotate: jest.fn(),
      setLineDash: jest.fn(),
      beginPath: jest.fn(),
      arc: jest.fn(),
      stroke: jest.fn(),
      restore: jest.fn(),
    }));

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

    axios.get.mockImplementation((url) => {
      if (url.includes("/participants/")) {
        return Promise.resolve({
          data: [{ id: 1, username: "kml", avatar_id: 0, score: 0 }],
        });
      }
      return Promise.resolve({
        data: { started: false, ended: false, status: "waiting" },
      });
    });
  });

  test("lets player open Background Design in lobby and switch preset themes without changing admin theme", async () => {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ theme_id: "ocean-gold", custom_gradient: "", custom_image_url: "" })
    );

    renderLobby();

    const lobbyRoot = await screen.findByTestId("lobby-root");
    expect(lobbyRoot).toHaveAttribute("data-theme-id", "ocean-gold");

    const bgBtn = screen.getByTestId("player-background-design-btn");
    expect(bgBtn).toHaveTextContent(/Background Design/i);
    fireEvent.click(bgBtn);

    expect(await screen.findByTestId("player-background-modal")).toBeInTheDocument();
    expect(screen.queryByText(/Signature crisp light arena/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-card-cosmic-neon"));

    await waitFor(() => {
      expect(screen.getByTestId("lobby-root")).toHaveAttribute(
        "data-theme-id",
        "cosmic-neon"
      );
    });

    const savedPlayerTheme = JSON.parse(
      localStorage.getItem(PLAYER_THEME_STORAGE_KEY)
    );
    expect(savedPlayerTheme.theme_id).toBe("cosmic-neon");

    // Admin global stage theme must remain isolated and untouched
    const adminTheme = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY));
    expect(adminTheme.theme_id).toBe("ocean-gold");
    expect(axios.post).not.toHaveBeenCalled();
  });

  test("lets player add a custom background image blended with the chosen theme and reset to default", async () => {
    const mockFileReader = {
      result: "data:image/png;base64,iVBORw0KGgo=",
      onload: null,
      onerror: null,
      readAsDataURL: jest.fn(function () {
        if (this.onload) this.onload();
      }),
    };
    const origFileReader = global.FileReader;
    global.FileReader = jest.fn(() => mockFileReader);

    try {
      renderLobby();

      await screen.findByTestId("lobby-root");
      fireEvent.click(screen.getByTestId("player-background-design-btn"));
      await screen.findByTestId("player-background-modal");

      fireEvent.click(screen.getByTestId("preset-card-midnight-aurora"));
      await waitFor(() => {
        expect(screen.getByTestId("lobby-root")).toHaveAttribute(
          "data-theme-id",
          "midnight-aurora"
        );
      });

      const fileInput = screen.getByLabelText(/Upload theme background image/i);
      const file = new File(["img"], "night.png", { type: "image/png" });
      fireEvent.change(fileInput, { target: { files: [file] } });

      expect(
        await screen.findByText(/^Blended with Midnight Aurora$/i)
      ).toBeInTheDocument();

      expect(screen.getByTestId("lobby-root").style.backgroundImage).toContain(
        "data:image/png;base64,iVBORw0KGgo="
      );

      // Player can toggle between Just Image (no color overlay) and With Color
      fireEvent.click(screen.getByTestId("image-mode-just-image"));
      expect(await screen.findByText(/^Just Image \(No Color\)$/i)).toBeInTheDocument();
      expect(
        JSON.parse(localStorage.getItem(PLAYER_THEME_STORAGE_KEY)).custom_gradient
      ).toBe("no-overlay");

      fireEvent.click(screen.getByTestId("image-mode-with-color"));
      expect(
        await screen.findByText(/^Blended with Midnight Aurora$/i)
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Reset Default/i }));
      await waitFor(() => {
        expect(screen.getByTestId("lobby-root")).toHaveAttribute(
          "data-theme-id",
          "ocean-gold"
        );
      });

      expect(
        screen.queryByText(/^Blended with Midnight Aurora$/i)
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Add Background Image/i })
      ).toBeInTheDocument();
      expect(
        JSON.parse(localStorage.getItem(PLAYER_THEME_STORAGE_KEY))
      ).toEqual(
        expect.objectContaining({
          theme_id: "ocean-gold",
          custom_image_url: "",
        })
      );
    } finally {
      global.FileReader = origFileReader;
    }
  });

  test("renders LiveAvatar on Lobby and lets player switch live smile/wink/wave/cheer action", async () => {
    renderLobby();

    await screen.findByTestId("lobby-root");
    const youImg = screen.getByAltText("You");
    expect(screen.getByTestId("live-avatar")).toBeInTheDocument();
    expect(screen.getByTestId("live-avatar-badge")).toBeInTheDocument();

    fireEvent.click(youImg);
    expect(await screen.findByTestId("avatar-picker-modal")).toBeInTheDocument();
    expect(screen.getByTestId("avatar-mood-selector")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("avatar-mood-wink"));
    expect(localStorage.getItem("quiz_player_avatar_mood")).toBe("wink");

    fireEvent.click(screen.getByRole("button", { name: /Close avatar picker/i }));
    await waitFor(() => {
      expect(screen.queryByTestId("avatar-picker-modal")).not.toBeInTheDocument();
    });

    expect(screen.getByTestId("live-avatar")).toHaveAttribute(
      "data-live-action",
      "wink"
    );
  });

  test("replaces lobby with synchronized topic countdown on game_start and navigates on Q1", async () => {
    let createdSocket = null;
    global.WebSocket = jest.fn(() => {
      createdSocket = {
        readyState: 1,
        send: jest.fn(),
        close: jest.fn(),
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
      };
      return createdSocket;
    });
    global.WebSocket.OPEN = 1;

    renderLobby();
    await screen.findByTestId("lobby-root");

    await waitFor(() => {
      expect(createdSocket && createdSocket.onmessage).toBeTruthy();
    });

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "game_start",
          game_pin: "827949",
          topic: "Python Fundamentals",
          countdown: 5,
          question_id: 1,
          status: "starting",
          started_at_ms: Date.now(),
          server_time_ms: Date.now(),
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }),
      });
    });

    expect(await screen.findByTestId("game-start-countdown")).toBeInTheDocument();
    expect(screen.getByTestId("countdown-topic-title")).toHaveTextContent(
      "Python Fundamentals"
    );
    expect(screen.getByTestId("countdown-player-name")).toHaveTextContent("kml");

    act(() => {
      createdSocket.onmessage({
        data: JSON.stringify({
          type: "question",
          expires_in: 20,
          question: { id: 1, text: "First Q?", choices: [] },
        }),
      });
    });

    expect(await screen.findByTestId("answer-page-route")).toBeInTheDocument();
  });

  test("advances from Lobby countdown onComplete without passing stale gameStart state", async () => {
    jest.useFakeTimers();
    try {
      const { useLocation } = require("react-router-dom");
      function AnswerSpy() {
        const loc = useLocation();
        return (
          <div
            data-testid="answer-page-route"
            data-has-gamestart={String(Boolean(loc.state?.gameStart))}
          >
            Answer Route
          </div>
        );
      }

      let createdSocket = null;
      global.WebSocket = jest.fn(() => {
        createdSocket = {
          readyState: 1,
          send: jest.fn(),
          close: jest.fn(),
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
        };
        return createdSocket;
      });
      global.WebSocket.OPEN = 1;

      let sessionState = { started: false, ended: false, state: "waiting" };
      axios.get.mockImplementation((url) => {
        if (url.includes("/participants/")) {
          return Promise.resolve({
            data: [{ id: 1, username: "kml", avatar_id: 0, score: 0 }],
          });
        }
        return Promise.resolve({ data: sessionState });
      });

      render(
        <ProfileProvider>
          <MemoryRouter initialEntries={["/lobby/827949"]}>
            <Routes>
              <Route path="/lobby/:sessionCode" element={<Lobby />} />
              <Route path="/answer/:sessionCode" element={<AnswerSpy />} />
            </Routes>
          </MemoryRouter>
        </ProfileProvider>
      );

      await act(async () => {
        await Promise.resolve();
      });

      act(() => {
        createdSocket.onmessage({
          data: JSON.stringify({
            type: "game_start",
            game_pin: "827949",
            topic: "Python Fundamentals",
            countdown: 5,
            question_id: 1,
            status: "starting",
            started_at_ms: Date.now(),
            server_time_ms: Date.now(),
            countdown_ms: 5000,
            go_ms: 650,
            countdown_remaining_ms: 5000,
            total_remaining_ms: 5650,
          }),
        });
      });

      expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("5");

      sessionState = { started: true, ended: false, state: "question" };
      await act(async () => {
        jest.advanceTimersByTime(5700);
        await Promise.resolve();
      });

      const answerEl = await screen.findByTestId("answer-page-route");
      expect(answerEl).toBeInTheDocument();
      expect(answerEl).toHaveAttribute("data-has-gamestart", "false");
    } finally {
      jest.useRealTimers();
    }
  });

  test("keeps two players' lobby backgrounds isolated on the same session PIN", async () => {
    const { unmount: unmountFirst } = renderLobby("827949");
    await screen.findByTestId("lobby-root");

    fireEvent.click(screen.getByTestId("player-background-design-btn"));
    fireEvent.click(await screen.findByTestId("preset-card-cosmic-neon"));
    await waitFor(() => {
      expect(screen.getByTestId("lobby-root")).toHaveAttribute("data-theme-id", "cosmic-neon");
    });
    unmountFirst();

    // Second player in separate tab (new sessionStorage, same shared localStorage)
    sessionStorage.clear();
    sessionStorage.setItem("playerName_827949", "kama");
    const { unmount: unmountSecond } = renderLobby("827949");
    expect(await screen.findByTestId("lobby-root")).toHaveAttribute("data-theme-id", "ocean-gold");

    fireEvent.click(screen.getByTestId("player-background-design-btn"));
    fireEvent.click(await screen.findByTestId("preset-card-emerald-arena"));
    await waitFor(() => {
      expect(screen.getByTestId("lobby-root")).toHaveAttribute("data-theme-id", "emerald-arena");
    });
    unmountSecond();

    // Original player still retains Cosmic Neon
    sessionStorage.clear();
    sessionStorage.setItem("playerName_827949", "kml");
    renderLobby("827949");
    expect(await screen.findByTestId("lobby-root")).toHaveAttribute("data-theme-id", "cosmic-neon");
  });
});

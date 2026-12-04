import React from "react";
import { act, render, screen } from "@testing-library/react";
import GameStartCountdown from "./GameStartCountdown";
import { resolveBackgroundTheme } from "../backgroundThemes";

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

describe("GameStartCountdown", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("announces topic, displays player avatar & name, and counts 5 -> 4 -> 3 -> 2 -> 1 -> GO! synchronously", () => {
    const onComplete = jest.fn();
    render(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          countdown: 5,
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }}
        playerName="Kiran"
        playerAvatarSrc="/Avatars/Professional.png"
        onComplete={onComplete}
      />
    );

    expect(screen.getByText("QUIZ STARTING")).toBeInTheDocument();
    expect(screen.getByTestId("countdown-topic-title")).toHaveTextContent(
      "Python Fundamentals"
    );
    expect(
      screen.getByText("Get ready to test your knowledge!")
    ).toBeInTheDocument();
    expect(screen.getByTestId("countdown-player-name")).toHaveTextContent("Kiran");
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("5");

    act(() => {
      jest.advanceTimersByTime(1050);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("4");

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("2");

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("1");

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("GO!");
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test("starts mid-countdown from remaining server time when player reconnects late", () => {
    const onComplete = jest.fn();
    render(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 2400,
          total_remaining_ms: 3050,
        }}
        playerName="ReconnectUser"
        onComplete={onComplete}
      />
    );

    // Must begin at 3 (never restarting from 5)
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    act(() => {
      jest.advanceTimersByTime(2450);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("GO!");

    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test("does not reset countdown when re-rendered with duplicate started_at_ms or new onComplete callback", () => {
    const onComplete1 = jest.fn();
    const onComplete2 = jest.fn();
    const startedAt = Date.now();
    const { rerender } = render(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          question_id: 10,
          started_at_ms: startedAt,
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }}
        onComplete={onComplete1}
      />
    );

    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("5");

    act(() => {
      jest.advanceTimersByTime(2100);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    // Re-render with a fresh object having the same started_at_ms and stale remaining_ms
    rerender(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          question_id: 10,
          started_at_ms: startedAt,
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }}
        onComplete={onComplete2}
      />
    );

    // Must stay at 3 instead of resetting back to 5
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    act(() => {
      jest.advanceTimersByTime(3600);
    });
    expect(onComplete1).not.toHaveBeenCalled();
    expect(onComplete2).toHaveBeenCalledTimes(1);
  });

  test("renders with primary ocean-gold background by default and supports custom theme", () => {
    const { rerender } = render(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          countdown: 5,
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }}
      />
    );

    const root = screen.getByTestId("game-start-countdown");
    expect(root).toHaveAttribute("data-theme-id", "ocean-gold");

    const midnightTheme = resolveBackgroundTheme({ theme_id: "midnight-aurora" });
    rerender(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          countdown: 5,
          countdown_ms: 5000,
          go_ms: 650,
          countdown_remaining_ms: 5000,
          total_remaining_ms: 5650,
        }}
        theme={midnightTheme}
      />
    );

    expect(screen.getByTestId("game-start-countdown")).toHaveAttribute(
      "data-theme-id",
      "midnight-aurora"
    );
  });
});

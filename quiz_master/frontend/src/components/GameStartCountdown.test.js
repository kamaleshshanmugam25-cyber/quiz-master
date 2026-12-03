import React from "react";
import { act, render, screen } from "@testing-library/react";
import GameStartCountdown from "./GameStartCountdown";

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

  test("announces topic, displays player avatar & name, and counts 3 -> 2 -> 1 -> GO! synchronously", () => {
    const onComplete = jest.fn();
    render(
      <GameStartCountdown
        gameStart={{
          game_pin: "452632",
          topic: "Python Fundamentals",
          countdown: 3,
          countdown_ms: 3000,
          go_ms: 650,
          countdown_remaining_ms: 3000,
          total_remaining_ms: 3650,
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
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("3");

    act(() => {
      jest.advanceTimersByTime(1050);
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
          countdown_ms: 3000,
          go_ms: 650,
          countdown_remaining_ms: 1400,
          total_remaining_ms: 2050,
        }}
        playerName="ReconnectUser"
        onComplete={onComplete}
      />
    );

    // Must begin at 2 (never restarting from 3)
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("2");

    act(() => {
      jest.advanceTimersByTime(1450);
    });
    expect(screen.getByTestId("countdown-beat-value")).toHaveTextContent("GO!");

    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

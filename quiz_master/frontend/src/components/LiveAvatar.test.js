import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import LiveAvatar, {
  AVATAR_MOOD_STORAGE_KEY,
  persistPlayerAvatarMood,
} from "./LiveAvatar";

describe("LiveAvatar", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    window.matchMedia = () => ({
      matches: false,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("renders live animated portrait with smiling/winking/waving action badge", () => {
    render(
      <LiveAvatar
        src="/Avatars/Professional.png"
        alt="Alice"
        size={62}
        mood="smile"
      />
    );

    expect(screen.getByAltText("Alice")).toBeInTheDocument();
    expect(screen.getByTestId("live-avatar")).toHaveAttribute(
      "data-live-action",
      "smile"
    );
    expect(screen.getByTestId("live-avatar-badge")).toBeInTheDocument();
  });

  test("cycles automatically across smile, wink, wave, and cheer in auto mode", () => {
    render(
      <LiveAvatar
        src="/Avatars/SmartBoy.png"
        alt="Bob"
        size={60}
        mood="auto"
        seed={0}
      />
    );

    const avatar = screen.getByTestId("live-avatar");
    const firstAction = avatar.getAttribute("data-live-action");
    expect(["smile", "wink", "wave", "cheer"]).toContain(firstAction);

    act(() => {
      jest.advanceTimersByTime(4200);
    });

    const nextAction = avatar.getAttribute("data-live-action");
    expect(["smile", "wink", "wave", "cheer"]).toContain(nextAction);
    expect(nextAction).not.toBe(firstAction);

    fireEvent.click(avatar);
    expect(avatar).toBeInTheDocument();
  });

  test("persists chosen player live avatar mood cleanly", () => {
    persistPlayerAvatarMood("wink");
    expect(localStorage.getItem(AVATAR_MOOD_STORAGE_KEY)).toBe("wink");
  });
});

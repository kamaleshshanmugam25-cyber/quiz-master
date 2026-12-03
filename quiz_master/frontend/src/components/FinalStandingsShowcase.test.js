import React from "react";
import { render, screen, within, act } from "@testing-library/react";
import FinalStandingsShowcase from "./FinalStandingsShowcase";
import { persistAndBroadcastTheme } from "../backgroundThemes";

const PLAYERS = [
  { id: 1, username: "kaml", score: 2680, correct_answers: 3, total_questions: 10, total_response_time: 12000, answered_count: 10 },
  { id: 2, username: "gopi", score: 871, correct_answers: 1, total_questions: 10, total_response_time: 9000, answered_count: 10 },
  { id: 3, username: "mani", score: 743, correct_answers: 1, total_questions: 10, total_response_time: 11000, answered_count: 10 },
  { id: 4, username: "bala", score: 671, correct_answers: 1, total_questions: 10, total_response_time: 7000, answered_count: 10 },
];

describe("FinalStandingsShowcase Rank 4+ list UI", () => {
  beforeEach(() => {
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
  });

  test("renders borderless list without outer container card while keeping Rank 4+ columns, chips, and YOU highlight", () => {
    const { container } = render(
      <FinalStandingsShowcase
        participants={PLAYERS}
        currentUsername="bala"
        revealStep={3}
      />
    );

    expect(screen.queryByText(/Remaining Standings/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Total Participants/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Quiz Champion/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Average Score/i)).not.toBeInTheDocument();
    const standingsWrapper = container.querySelector(".qm-standings-card");
    expect(standingsWrapper).toHaveStyle({ background: "transparent" });

    const table = screen.getByRole("table", { name: /Leaderboard Standings/i });
    expect(within(table).getByText("Rank")).toBeInTheDocument();
    expect(within(table).getByText("Player Name")).toBeInTheDocument();
    expect(within(table).getByText("Score")).toBeInTheDocument();
    expect(within(table).getByText("Correct Answers")).toBeInTheDocument();
    expect(within(table).getByText("Time Taken")).toBeInTheDocument();
    expect(within(table).getByText("Status")).toBeInTheDocument();

    expect(within(table).getByText("#4")).toBeInTheDocument();
    expect(within(table).getByText("bala")).toBeInTheDocument();
    expect(within(table).getByText("YOU")).toBeInTheDocument();
    expect(within(table).getByText("671")).toBeInTheDocument();
    expect(within(table).getByText("1 / 10")).toBeInTheDocument();
    expect(within(table).getByText("00:07")).toBeInTheDocument();
    expect(within(table).getByText("Qualified")).toBeInTheDocument();

    const firstCol = screen.getByTestId("podium-col-1");
    const secondCol = screen.getByTestId("podium-col-2");
    const thirdCol = screen.getByTestId("podium-col-3");
    expect(within(firstCol).getByText("1ST")).toBeInTheDocument();
    expect(within(firstCol).getByText("kaml")).toBeInTheDocument();
    expect(within(firstCol).getByText("2,680 pts")).toBeInTheDocument();
    expect(within(firstCol).getByText("3 / 10")).toBeInTheDocument();
    expect(within(secondCol).getByText("2ND")).toBeInTheDocument();
    expect(within(thirdCol).getByText("3RD")).toBeInTheDocument();
    expect(screen.getByTestId("podium-stage-plinth")).toBeInTheDocument();
  });

  test("renders single-winner 3D podium cleanly without Rank 2/3 columns", () => {
    render(
      <FinalStandingsShowcase
        participants={[{ id: 9, username: "km", score: 0 }]}
        revealStep={3}
      />
    );

    const firstCol = screen.getByTestId("podium-col-1");
    expect(within(firstCol).getByText("km")).toBeInTheDocument();
    expect(within(firstCol).getByText("0 pts")).toBeInTheDocument();
    expect(within(firstCol).getByText("1ST")).toBeInTheDocument();
    expect(screen.queryByTestId("podium-col-2")).not.toBeInTheDocument();
    expect(screen.queryByTestId("podium-col-3")).not.toBeInTheDocument();
    expect(screen.getByTestId("podium-stage-plinth")).toBeInTheDocument();
    expect(screen.getByTestId("stage-animated-bg")).toBeInTheDocument();
  });

  test("updates podium background theme dynamically when admin broadcasts a theme change", () => {
    render(
      <FinalStandingsShowcase
        participants={[{ id: 9, username: "km", score: 100 }]}
        revealStep={3}
      />
    );

    const root = screen.getByTestId("final-standings-root");
    expect(root).toHaveAttribute("data-theme-id", "ocean-gold");

    act(() => {
      persistAndBroadcastTheme({ theme_id: "midnight-aurora" });
    });

    expect(root).toHaveAttribute("data-theme-id", "midnight-aurora");

    act(() => {
      persistAndBroadcastTheme({
        theme_id: "cosmic-neon",
        custom_image_url: "/media/backgrounds/cosmic.jpg",
      });
    });

    expect(root).toHaveAttribute("data-theme-id", "cosmic-neon");
    expect(root.style.backgroundImage).toContain("/media/backgrounds/cosmic.jpg");
  });
});

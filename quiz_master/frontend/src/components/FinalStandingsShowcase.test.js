import React from "react";
import { render, screen, within } from "@testing-library/react";
import FinalStandingsShowcase from "./FinalStandingsShowcase";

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
  });
});

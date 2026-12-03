import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { ProfileProvider } from "../context/ProfileContext";
import AudienceJoin from "./AudienceJoin";
import AudienceEnterCode from "./AudienceEnterCode";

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

describe("Attendee Join & Enter Code animated background", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();
    axios.get.mockResolvedValue({ data: { started: false, finished: false } });
  });

  test("renders JoinAnimatedBackdrop behind AudienceJoin card", async () => {
    render(
      <ProfileProvider>
        <MemoryRouter initialEntries={["/join/details?code=707877"]}>
          <Routes>
            <Route path="/join/details" element={<AudienceJoin />} />
          </Routes>
        </MemoryRouter>
      </ProfileProvider>
    );

    expect(screen.getByText(/Attendee Profile/i)).toBeInTheDocument();
    expect(screen.getByText(/SESSION PIN #707877/i)).toBeInTheDocument();
    const backdrop = screen.getByTestId("join-animated-backdrop");
    expect(backdrop).toBeInTheDocument();
    expect(backdrop).toHaveAttribute("aria-hidden", "true");

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalled();
    });
  });

  test("renders JoinAnimatedBackdrop behind AudienceEnterCode card", () => {
    render(
      <MemoryRouter initialEntries={["/join"]}>
        <Routes>
          <Route path="/join" element={<AudienceEnterCode />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Enter your 6-digit presentation PIN/i)).toBeInTheDocument();
    const backdrop = screen.getByTestId("join-animated-backdrop");
    expect(backdrop).toBeInTheDocument();
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
  });
});

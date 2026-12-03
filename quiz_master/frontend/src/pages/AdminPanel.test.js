import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import axios from "axios";
import { AdminUIProvider } from "../context/AdminUIContext";
import AdminLayout from "../components/AdminLayout";
import AdminPanel from "./AdminPanel";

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

function renderDashboard() {
  return render(
    <MotionConfig reducedMotion="user">
      <AdminUIProvider>
        <MemoryRouter initialEntries={["/admin"]}>
          <AdminLayout>
            <Routes>
              <Route path="/admin" element={<AdminPanel />} />
              <Route path="/admin/create-quiz" element={<div data-testid="create-quiz-route">Create Quiz Route</div>} />
              <Route path="/admin/quiz-management" element={<div data-testid="host-live-route">Host Live Route</div>} />
              <Route path="/admin-login" element={<div>Login Route</div>} />
            </Routes>
          </AdminLayout>
        </MemoryRouter>
      </AdminUIProvider>
    </MotionConfig>
  );
}

describe("AdminPanel Welcome Back Banner", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    window.matchMedia = () => ({
      matches: false,
      media: "",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    });

    localStorage.setItem("authToken", "test-token");
    axios.get.mockImplementation((url) => {
      if (url.includes("api/quizsets/")) {
        return Promise.resolve({ data: [{ id: 1, title: "Set 1" }] });
      }
      if (url.includes("api/reports/1/")) {
        return Promise.resolve({
          data: {
            total_joined: 5,
            present_count: 1,
            participants: [{ id: 10, username: "dcc", score: 1695, submitted: true, time_seconds: 6 }],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  test("displays personalized Welcome back greeting without live telemetry subtitle", async () => {
    localStorage.setItem("adminUsername", "admin");
    renderDashboard();

    const heading = await screen.findByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("Welcome back, Admin!");

    const banner = screen.getByRole("region", { name: /welcome banner/i });
    expect(within(banner).queryByText(/Tracking live telemetry for/i)).not.toBeInTheDocument();
  });

  test("formats email-based adminUsername cleanly and falls back to Admin when missing", async () => {
    localStorage.setItem("adminUsername", "sarah@vdart.com");
    const { unmount } = renderDashboard();

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Welcome back, Sarah!");
    unmount();

    localStorage.removeItem("adminUsername");
    renderDashboard();
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Welcome back, Admin!");
  });

  test("quick action buttons navigate to Create Quiz and Host Live", async () => {
    localStorage.setItem("adminUsername", "admin");
    const { unmount } = renderDashboard();

    const banner = await screen.findByRole("region", { name: /welcome banner/i });
    fireEvent.click(within(banner).getByRole("button", { name: /create quiz/i }));
    expect(await screen.findByTestId("create-quiz-route")).toBeInTheDocument();

    unmount();
    renderDashboard();

    const bannerAgain = await screen.findByRole("region", { name: /welcome banner/i });
    fireEvent.click(within(bannerAgain).getByRole("button", { name: /host live/i }));
    expect(await screen.findByTestId("host-live-route")).toBeInTheDocument();
  });
});

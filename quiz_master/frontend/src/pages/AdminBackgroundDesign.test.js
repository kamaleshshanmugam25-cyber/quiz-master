import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import axios from "axios";
import { AdminUIProvider } from "../context/AdminUIContext";
import AdminLayout from "../components/AdminLayout";
import AdminBackgroundDesign from "./AdminBackgroundDesign";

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

function renderPage() {
  return render(
    <MotionConfig reducedMotion="user">
      <AdminUIProvider>
        <MemoryRouter initialEntries={["/admin/background-design"]}>
          <AdminLayout>
            <Routes>
              <Route path="/admin/background-design" element={<AdminBackgroundDesign />} />
              <Route path="/admin-login" element={<div data-testid="admin-login-route">Admin Login</div>} />
            </Routes>
          </AdminLayout>
        </MemoryRouter>
      </AdminUIProvider>
    </MotionConfig>
  );
}

describe("AdminBackgroundDesign (Admin Only)", () => {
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
  });

  test("redirects unauthenticated users to /admin-login without rendering studio controls", async () => {
    renderPage();
    expect(await screen.findByTestId("admin-login-route")).toBeInTheDocument();
    expect(screen.queryByText(/Stage & Podium Theme Presets/i)).not.toBeInTheDocument();
  });

  test("lets authenticated admin apply a preset immediately in one click", async () => {
    localStorage.setItem("authToken", "admin-token-123");
    axios.get.mockImplementation((url) => {
      if (url.includes("api/quizsets/")) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes("api/background-theme/")) {
        return Promise.resolve({ data: { theme_id: "ocean-gold", custom_gradient: "", custom_image_url: "" } });
      }
      return Promise.resolve({ data: {} });
    });
    axios.post.mockResolvedValue({
      data: { theme_id: "cosmic-neon", custom_gradient: "", custom_image_url: "" },
    });

    renderPage();

    expect(await screen.findByText(/Stage & Podium Theme Presets/i)).toBeInTheDocument();
    expect(screen.queryByText(/Signature crisp light arena/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Admin Only/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-card-cosmic-neon"));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/background-theme/"),
        { theme_id: "cosmic-neon", custom_gradient: "", custom_image_url: "" },
        expect.objectContaining({
          headers: { Authorization: "Token admin-token-123" },
        })
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/Cosmic Neon applied/i);
  });

  test("lets authenticated admin upload a background image blended with the selected theme and remove it", async () => {
    localStorage.setItem("authToken", "admin-token-123");
    axios.get.mockImplementation((url) => {
      if (url.includes("api/quizsets/")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({
        data: { theme_id: "midnight-aurora", custom_gradient: "", custom_image_url: "" },
      });
    });
    axios.post.mockImplementation((url, body) => {
      if (url.includes("api/background-theme/upload/")) {
        return Promise.resolve({ data: { url: "/media/backgrounds/aurora.png" } });
      }
      return Promise.resolve({ data: body });
    });

    renderPage();

    await screen.findByText(/Stage & Podium Theme Presets/i);
    await waitFor(() => {
      expect(screen.getByTestId("preview-theme-name")).toHaveTextContent("Midnight Aurora");
    });
    expect(screen.getByTestId("theme-image-card")).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Upload theme background image/i);
    const pngFile = new File(["png"], "aurora.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/background-theme/upload/"),
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: "Token admin-token-123" }),
        })
      );
    });

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/background-theme/"),
        {
          theme_id: "midnight-aurora",
          custom_gradient: "",
          custom_image_url: "/media/backgrounds/aurora.png",
        },
        expect.objectContaining({
          headers: { Authorization: "Token admin-token-123" },
        })
      );
    });

    expect(await screen.findByText(/^Blended with Midnight Aurora$/i)).toBeInTheDocument();

    // Switch between Just Image (no color wash) and With Color (theme wash)
    fireEvent.click(screen.getByTestId("image-mode-just-image"));
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/background-theme/"),
        {
          theme_id: "midnight-aurora",
          custom_gradient: "no-overlay",
          custom_image_url: "/media/backgrounds/aurora.png",
        },
        expect.any(Object)
      );
    });
    expect(await screen.findByText(/^Just Image \(No Color\)$/i)).toBeInTheDocument();
    expect(screen.getByTestId("preview-theme-name")).toHaveTextContent("Just Image");

    fireEvent.click(screen.getByTestId("image-mode-with-color"));
    expect(await screen.findByText(/^Blended with Midnight Aurora$/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Remove theme background image/i }));
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/background-theme/"),
        { theme_id: "midnight-aurora", custom_gradient: "", custom_image_url: "" },
        expect.any(Object)
      );
    });
  });

  test("redirects to /admin-login when backend returns 403 Forbidden", async () => {
    localStorage.setItem("authToken", "non-staff-token");
    axios.get.mockImplementation((url) => {
      if (url.includes("api/quizsets/")) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: { theme_id: "ocean-gold" } });
    });
    axios.post.mockRejectedValue({ response: { status: 403 } });

    renderPage();

    await screen.findByText(/Stage & Podium Theme Presets/i);
    fireEvent.click(screen.getByTestId("preset-card-cosmic-neon"));

    expect(await screen.findByTestId("admin-login-route")).toBeInTheDocument();
  });
});

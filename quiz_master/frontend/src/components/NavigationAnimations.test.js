import React from "react";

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

import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { AdminUIProvider } from "../context/AdminUIContext";
import AdminLayout from "./AdminLayout";
import AdminSidebar from "./AdminSidebar";
import PageTransition from "./PageTransition";

jest.mock("axios", () => ({
  get: jest.fn(() => Promise.resolve({ data: {} })),
  post: jest.fn(() => Promise.resolve({ data: {} })),
  delete: jest.fn(() => Promise.resolve({ data: {} })),
}));

let reducedMotionEnabled = false;
const mediaListeners = new Set();

function installMatchMediaMock() {
  window.matchMedia = (query) => ({
    get matches() {
      return reducedMotionEnabled && query.includes("prefers-reduced-motion");
    },
    media: query,
    onchange: null,
    addListener: (cb) => mediaListeners.add(cb),
    removeListener: (cb) => mediaListeners.delete(cb),
    addEventListener: (_evt, cb) => mediaListeners.add(cb),
    removeEventListener: (_evt, cb) => mediaListeners.delete(cb),
    dispatchEvent: () => true,
  });
}

function setReducedMotion(enabled) {
  reducedMotionEnabled = enabled;
  mediaListeners.forEach((cb) => cb({ matches: enabled }));
}

installMatchMediaMock();

function DummyPage({ title }) {
  return <h1 data-testid="page-heading">{title}</h1>;
}

function AdminTestHarness() {
  const location = useLocation();
  return (
    <AdminLayout>
      <Routes location={location}>
        <Route path="/admin" element={<DummyPage title="Dashboard View" />} />
        <Route path="/admin/create-quiz" element={<DummyPage title="Create Quiz View" />} />
        <Route path="/admin/quiz-management" element={<DummyPage title="Host Live View" />} />
        <Route path="/admin/library" element={<DummyPage title="Library View" />} />
        <Route path="/admin/reports" element={<DummyPage title="Reports View" />} />
      </Routes>
    </AdminLayout>
  );
}

describe("Quiz Master Sidebar & Page Transitions", () => {
  beforeEach(() => {
    localStorage.clear();
    setReducedMotion(false);
  });

  test("toggles desktop sidebar expand/collapse and persists state", () => {
    render(
      <MotionConfig reducedMotion="user">
        <AdminUIProvider>
          <MemoryRouter initialEntries={["/admin"]}>
            <AdminSidebar />
          </MemoryRouter>
        </AdminUIProvider>
      </MotionConfig>
    );

    const toggleBtn = screen.getByRole("button", { name: /collapse sidebar/i });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    fireEvent.click(toggleBtn);
    const expandBtn = screen.getByRole("button", { name: /expand sidebar/i });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem("adminSidebarCollapsed")).toBe("true");
  });

  test("opens mobile drawer and closes it when a navigation item is selected", async () => {
    render(
      <MotionConfig reducedMotion="user">
        <AdminUIProvider>
          <MemoryRouter initialEntries={["/admin"]}>
            <AdminTestHarness />
          </MemoryRouter>
        </AdminUIProvider>
      </MotionConfig>
    );

    const hamburger = screen.getByRole("button", { name: /open navigation/i });
    fireEvent.click(hamburger);

    const dialog = await screen.findByRole("dialog", { name: /navigation menu/i });
    expect(dialog).toBeInTheDocument();

    const drawerButtons = screen.getAllByRole("button", { name: "Library" });
    fireEvent.click(drawerButtons[drawerButtons.length - 1]);

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /navigation menu/i })).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId("page-heading")).toHaveTextContent("Library View");
    });
  });

  test("keeps single persistent sidebar and renders single page per route across navigations", async () => {
    render(
      <MotionConfig reducedMotion="user">
        <AdminUIProvider>
          <MemoryRouter initialEntries={["/admin"]}>
            <AdminTestHarness />
          </MemoryRouter>
        </AdminUIProvider>
      </MotionConfig>
    );

    expect(screen.getAllByRole("complementary")).toHaveLength(1);
    expect(screen.getAllByTestId("page-heading")).toHaveLength(1);
    expect(screen.getByTestId("page-heading")).toHaveTextContent("Dashboard View");

    fireEvent.click(screen.getByRole("button", { name: "Reports & Stats" }));

    await waitFor(() => {
      expect(screen.getByTestId("page-heading")).toHaveTextContent("Reports View");
    });
    expect(screen.getAllByRole("complementary")).toHaveLength(1);
    expect(screen.getAllByTestId("page-heading")).toHaveLength(1);
  });

  test("respects prefers-reduced-motion without transform slide styles", () => {
    setReducedMotion(true);

    const { container } = render(
      <MotionConfig reducedMotion="user">
        <AnimatePresence mode="wait">
          <PageTransition key="/test">
            <div>Reduced Motion Content</div>
          </PageTransition>
        </AnimatePresence>
      </MotionConfig>
    );

    expect(screen.getByText("Reduced Motion Content")).toBeInTheDocument();
    const wrapper = container.firstChild;
    expect(wrapper.style.transformOrigin).toBe("");
  });
});

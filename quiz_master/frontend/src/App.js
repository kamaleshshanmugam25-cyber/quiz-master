import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";

import { AdminUIProvider } from "./context/AdminUIContext";
import VideoLoader from "./components/VideoLoader";
import AdminLayout from "./components/AdminLayout";
import PageTransition from "./components/PageTransition";
import "./App.css";

// Lazy Loading Pages
const Landing = lazy(() => import("./pages/Landing"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AudienceJoin = lazy(() => import("./pages/AudienceJoin"));
const AnswerPage = lazy(() => import("./pages/AnswerPage"));
const ResultPage = lazy(() => import("./pages/ResultPage"));
const QuizManagement = lazy(() => import("./pages/QuizManagement"));
const Library = lazy(() => import("./pages/Library"));
const QuizSetEditor = lazy(() => import("./pages/QuizSetEditor"));
const HostActiveQuiz = lazy(() => import("./pages/HostActiveQuiz"));
const AudienceDisplay = lazy(() => import("./pages/AudienceDisplay"));
const ParticipantBubbles = lazy(() => import("./pages/ParticipantBubbles"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminBackgroundDesign = lazy(() => import("./pages/AdminBackgroundDesign"));
const CreateQuiz = lazy(() => import("./pages/CreateQuiz"));
const AudienceEnterCode = lazy(() => import("./pages/AudienceEnterCode"));
const AlreadyJoined = lazy(() => import("./pages/AlreadyJoined"));
const LobbyGate = lazy(() => import("./pages/LobbyGate"));

function AnimatedRoutes() {
  const location = useLocation();
  const isAdminRoute =
    location.pathname === "/admin" || location.pathname.startsWith("/admin/");

  const outerRouteKey = isAdminRoute
    ? "admin-shell"
    : location.pathname.startsWith("/participant-bubbles")
    ? "/participant-bubbles"
    : location.pathname;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isAdminRoute ? (
        <PageTransition
          key="admin-shell"
          variant="fade"
          className="min-h-screen w-full"
        >
          <AdminLayout>
            <Routes location={location}>
              <Route path="/admin" element={<AdminPanel />} />
              <Route path="/admin/create-quiz" element={<CreateQuiz />} />
              <Route path="/admin/quiz-management" element={<QuizManagement />} />
              <Route path="/admin/library" element={<Library />} />
              <Route
                path="/admin/quiz-set/:quizSetId/edit"
                element={<QuizSetEditor />}
              />
              <Route
                path="/admin/active/:sessionCode"
                element={<HostActiveQuiz />}
              />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route path="/admin/background-design" element={<AdminBackgroundDesign />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
            </Routes>
          </AdminLayout>
        </PageTransition>
      ) : (
        <PageTransition key={outerRouteKey} className="min-h-screen w-full">
          <Suspense
            fallback={
              <VideoLoader
                title="Loading Quiz Master..."
                subtitle="Preparing your experience"
              />
            }
          >
            <Routes location={location}>
              <Route path="/" element={<Landing />} />
              <Route path="/admin-login" element={<AdminLogin />} />
              <Route path="/join" element={<AudienceEnterCode />} />
              <Route path="/join/details" element={<AudienceJoin />} />
              <Route path="/already-joined" element={<AlreadyJoined />} />
              <Route path="/lobby/:sessionCode" element={<LobbyGate />} />
              <Route path="/answer/:sessionCode" element={<AnswerPage />} />
              <Route path="/result/:sessionCode" element={<ResultPage />} />
              <Route
                path="/audience/:sessionCode"
                element={<AudienceDisplay />}
              />
              <Route
                path="/participant-bubbles/*"
                element={<ParticipantBubbles />}
              />
            </Routes>
          </Suspense>
        </PageTransition>
      )}
    </AnimatePresence>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AdminUIProvider>
        <Router>
          <AnimatedRoutes />
        </Router>
      </AdminUIProvider>
    </MotionConfig>
  );
}

export default App;

import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import AdminLogin from "./pages/AdminLogin";
import AdminPanel from "./pages/AdminPanel";
import AudienceJoin from "./pages/AudienceJoin";
import AnswerPage from "./pages/AnswerPage";
import ResultPage from "./pages/ResultPage";
import Landing from "./pages/Landing";
import Lobby from "./pages/Lobby";
import QuizManagement from "./pages/QuizManagement";
import QuizSetEditor from "./pages/QuizSetEditor";
import HostActiveQuiz from "./pages/HostActiveQuiz";
import AudienceDisplay from "./pages/AudienceDisplay";
import AdminSettings from "./pages/AdminSettings";
import AdminReports from "./pages/AdminReports";
import AudienceEnterCode from "./pages/AudienceEnterCode";
import AlreadyJoined from "./pages/AlreadyJoined";
import { AdminUIProvider } from "./context/AdminUIContext";
import LobbyGate from "./pages/LobbyGate";

function App() {
  return (
    <AdminUIProvider>
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/admin/quiz-management" element={<QuizManagement />} />
        <Route path="/admin/quiz-set/:quizSetId/edit" element={<QuizSetEditor />} />
        <Route path="/admin/active/:sessionCode" element={<HostActiveQuiz />} />
        <Route path="/admin/settings" element={<AdminSettings />} />
        <Route path="/admin/reports" element={<AdminReports />} />
        <Route path="/join" element={<AudienceEnterCode />} />
        <Route path="/join/details" element={<AudienceJoin />} />
        <Route path="/already-joined" element={<AlreadyJoined />} />
        <Route path="/lobby/:sessionCode" element={<LobbyGate />} />
        <Route path="/answer/:sessionCode" element={<AnswerPage />} />
        <Route path="/result/:sessionCode" element={<ResultPage />} />
        <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
      </Routes>
    </Router>
    </AdminUIProvider>
  );
}

export default App;

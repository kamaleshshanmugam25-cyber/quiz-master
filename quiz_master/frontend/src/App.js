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
import Library from "./pages/Library";
import QuizSetEditor from "./pages/QuizSetEditor";
import HostActiveQuiz from "./pages/HostActiveQuiz";
import AudienceDisplay from "./pages/AudienceDisplay";
import ParticipantBubbles from "./pages/ParticipantBubbles";
import AdminReports from "./pages/AdminReports";
import CreateQuiz from "./pages/CreateQuiz";
import AudienceEnterCode from "./pages/AudienceEnterCode";
import AlreadyJoined from "./pages/AlreadyJoined";
import { AdminUIProvider } from "./context/AdminUIContext";
import LobbyGate from "./pages/LobbyGate";
import './App.css';


function App() {
  return (
    <AdminUIProvider>
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/admin/create-quiz" element={<CreateQuiz />} />
        <Route path="/admin/quiz-management" element={<QuizManagement />} />
        <Route path="/admin/library" element={<Library />} />
        <Route path="/admin/quiz-set/:quizSetId/edit" element={<QuizSetEditor />} />
        <Route path="/admin/active/:sessionCode" element={<HostActiveQuiz />} />
        <Route path="/admin/reports" element={<AdminReports />} />
        <Route path="/join" element={<AudienceEnterCode />} />
        <Route path="/join/details" element={<AudienceJoin />} />
        <Route path="/already-joined" element={<AlreadyJoined />} />
        <Route path="/lobby/:sessionCode" element={<LobbyGate />} />
        <Route path="/answer/:sessionCode" element={<AnswerPage />} />
        <Route path="/result/:sessionCode" element={<ResultPage />} />
        <Route path="/audience/:sessionCode" element={<AudienceDisplay />} />
  <Route path="/participant-bubbles/*" element={<ParticipantBubbles />} />
      </Routes>
    </Router>
    </AdminUIProvider>
  );
}

export default App;
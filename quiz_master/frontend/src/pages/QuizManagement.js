import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../config";
import AdminSidebar from "../components/AdminSidebar";


export default function QuizManagement() {
  const navigate = useNavigate();
  const [savedSets, setSavedSets] = useState([]);
  const [selectedSets, setSelectedSets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [lastSessionCode, setLastSessionCode] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [popupMessage, setPopupMessage] = useState("");
  const [showConfirmPopup, setShowConfirmPopup] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [onConfirmAction, setOnConfirmAction] = useState(null);
  const token = useMemo(() => localStorage.getItem("authToken"), []);

  useEffect(() => {
    const load = async () => {
      try {
        const quizSetsResponse = await axios.get(apiUrl("api/quizsets/"), {
          headers: { Authorization: `Token ${token}` },
        });
        setSavedSets(quizSetsResponse.data || []);
      } catch (e) {
        console.error(e);
        if (e.response?.status === 401 || e.response?.status === 403) navigate("/admin-login");
      }
    };
    load();
  }, [token, navigate]);

  const addToStart = (quizSet) => {
    if (selectedSets.find((s) => s.id === quizSet.id)) return;
    setSelectedSets((prev) => [...prev, quizSet]);
  };

  const removeFromStart = (id) => setSelectedSets((prev) => prev.filter((s) => s.id !== id));

  const createSession = async () => {
    if (selectedSets.length === 0) {
      setPopupMessage("Please add at least one quiz set before creating a session");
      setShowPopup(true);
      return;
    }

    setLoading(true);
    try {
      const quizSetIds = selectedSets.map(set => set.id);
      const r = await axios.post(
        apiUrl("api/create_session/"),
        { quiz_set_ids: quizSetIds },
        { headers: { Authorization: `Token ${token}` } }
      );

      const code = r.data.code;
      setLastSessionCode(code);

      navigate(`/admin/active/${code}`);

      const audienceUrl = `${window.location.origin}/audience/${code}`;
      const participantUrl = `${window.location.origin}/participant-bubbles/${code}`;

      window.open(audienceUrl, `audienceWindow_${code}`);
      window.open(participantUrl, `participantWindow_${code}`);

      setPopupBlocked(true);

    } catch (e) {
      const resp = e.response;

      // Handle 409 Conflict - Active session already exists (expected behavior)
      if (resp && resp.status === 409) {
        const existingCode = resp.data?.code;
        
        if (existingCode) {
          setConfirmMessage(`There is already an active session (${existingCode}). Do you want to go there?`);
          setOnConfirmAction(() => () => {
            // Navigate to existing session
            navigate(`/admin/active/${existingCode}`);

            const audienceUrl = `${window.location.origin}/audience/${existingCode}`;
            const participantUrl = `${window.location.origin}/participant-bubbles/${existingCode}`;

            window.open(audienceUrl, `audienceWindow_${existingCode}`);
            window.open(participantUrl, `participantWindow_${existingCode}`);

            setPopupBlocked(true);
          });
          setShowConfirmPopup(true);
        } else {
          // Fallback if code is not in response
          setPopupMessage("An active session already exists. Please end it first before creating a new one.");
          setShowPopup(true);
        }
        return;
      }

      // Log other errors to console
      console.error("Error creating session:", e);
      
      if (resp?.data?.error) {
        setPopupMessage(resp.data.error);
        setShowPopup(true);
      } else {
        setPopupMessage("Failed to create session. Please try again.");
        setShowPopup(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const openParticipantTabManually = (code) => {
    const final = code || lastSessionCode;
    if (!final) return;
    window.open(`${window.location.origin}/participant-bubbles?code=${final}`, "participantWindow");
    setPopupBlocked(false);
  };

  return (
    <div className="font-['Montserrat'] min-h-screen bg-white relative flex">
      {/* Fixed Sidebar */}
      <div className="fixed left-0 top-0 h-screen z-[1000] max-md:-translate-x-full max-md:transition-transform max-md:duration-300">
        <AdminSidebar />
      </div>

      {/* Popup Blocked Alert */}
      {popupBlocked && (
        <div className="fixed top-4 sm:top-5 right-4 sm:right-5 z-[2000] bg-gray-900 text-white px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-lg shadow-lg flex items-center gap-2 flex-wrap max-w-[calc(100%-32px)] sm:max-w-none">
          <span className="text-sm">
            Participant tab was blocked by the browser.
          </span>
          <button
            onClick={() => openParticipantTabManually()}
            className="bg-green-500 text-white border-none px-3 py-1.5 rounded-md cursor-pointer font-semibold text-xs sm:text-sm hover:bg-green-600 active:scale-95 transition-all"
          >
            Open
          </button>
        </div>
      )}

      {/* Main Content Area */}
<div
  className={`ml-0 md:ml-[260px] w-full md:w-[calc(100%-260px)] min-h-screen max-h-screen relative transition-[margin-left] duration-300 ${
    showPopup || showConfirmPopup ? "blur-background" : ""
  }`}
>
        {/* Content Container */}
        <div className="max-w-7xl mx-auto py-4 sm:py-6 md:py-8 px-4 sm:px-6 md:px-8 relative z-10">
          <div className="bg-white w-[90%] rounded-lg md:rounded-2xl p-4 sm:p-6 md:p-8 shadow-xl">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 md:mb-8 border-b-2 border-gray-100 pb-4 gap-4">
              <h1 className="m-0 text-gray-800 text-2xl sm:text-3xl md:text-4xl font-bold">
                Go Live
              </h1>
              <div className="flex gap-3 w-full sm:w-auto flex-wrap">
                <button
                  onClick={() => navigate("/admin")}
                  className="px-4 py-2.5 rounded-lg border-2 border-[var(--admin-button)] bg-white text-[var(--admin-button)] font-semibold cursor-pointer transition-all duration-300 flex-1 sm:flex-none min-w-[120px] text-sm hover:-translate-y-0.5 hover:shadow-md active:scale-95"
                >
                  Back to Dashboard
                </button>
                <button
                  onClick={createSession}
                  disabled={selectedSets.length === 0 || loading}
                  className={`px-4 py-2.5 rounded-lg border-none font-semibold cursor-pointer transition-all duration-300 flex-1 sm:flex-none min-w-[140px] text-sm ${
                    selectedSets.length === 0 || loading
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-[var(--admin-link)] text-white hover:-translate-y-0.5 hover:shadow-md active:scale-95'
                  }`}
                >
                  {loading ? "Creating..." : "Create Session"}
                </button>
              </div>
            </div>

            {/* Left Column - Available Quiz Sets */}
              <div className="flex-1">
                <h2 className="text-gray-800 mb-4 text-xl sm:text-2xl font-bold">
                  Available Quiz Sets
                </h2>
                {savedSets.length === 0 && (
                  <div className="text-center py-8 md:py-12 text-gray-500 text-sm md:text-base">
                    No saved quiz sets found. Create quiz sets in the Admin Panel first.
                  </div>
                )}
                <div className="space-y-2">
                  {savedSets.map((quizSet) => {
                    const isSelected = selectedSets.find((s) => s.id === quizSet.id);
                    return (
                      
                      <div 
                        key={quizSet.id} 
                        className={`flex items-center justify-between p-4 rounded-lg transition-all duration-200 ${
                          isSelected ? 'bg-indigo-50 border-l-4 border-indigo-500' : 'bg-gray-50 hover:bg-gray-100 border-l-4 border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
                            isSelected ? 'bg-indigo-500 border-indigo-500' : 'border-gray-400'
                          }`}></div>
                          <div className="flex-1 min-w-0">
                            <h3 className="m-0 text-gray-800 text-base sm:text-lg font-semibold truncate">
                              {quizSet.title}
                            </h3>
                            <p className="m-0 text-gray-600 text-sm">
                              {quizSet.questions?.length || 0} questions
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => isSelected ? removeFromStart(quizSet.id) : addToStart(quizSet)}
                          className={`px-4 py-2 rounded-md border-none font-semibold cursor-pointer transition-all duration-300 text-xs sm:text-sm min-w-[120px] whitespace-nowrap hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${
                            isSelected 
                              ? 'bg-red-500 text-white hover:bg-red-600' 
                              : 'bg-[var(--admin-link)] text-white hover:bg-indigo-700'
                          }`}
                        >
                          {isSelected ? "Remove" : "Add to Session"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
          </div>
        </div>
      </div>

      {/* Alert Popup */}
      {showPopup && (
        <div className="fixed inset-0 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded-2xl shadow-lg w-[90%] max-w-sm text-center border-2 border-gray-200">
            <h2 className="text-lg font-semibold text-gray-800 mb-2">{popupMessage}</h2>
            <button
              onClick={() => setShowPopup(false)}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Confirm Popup */}
       {showConfirmPopup && (
  <>
<div className="popup-overlay"></div> {/* <-- new */}
    <div className="fixed inset-0 flex justify-center items-center z-50">
      <div className="bg-white p-6 rounded-2xl shadow-lg w-[90%] max-w-sm text-center border-2 border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">{confirmMessage}</h2>
        <div className="flex justify-center gap-4">
          <button
            onClick={() => {
              setShowConfirmPopup(false);
              if (onConfirmAction) onConfirmAction();
            }}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg"
          >
            Yes
          </button>
          <button
            onClick={() => setShowConfirmPopup(false)}
            className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg"
          >
            No
          </button>
        </div>
      </div>
    </div>
  </>
)}
    </div>
  );
}
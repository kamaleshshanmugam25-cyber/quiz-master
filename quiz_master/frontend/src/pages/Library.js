import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { apiUrl } from "../config";
import AdminSidebar from "../components/AdminSidebar";

export default function Library() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const [savedSets, setSavedSets] = useState([]);
  const [selectedSets, setSelectedSets] = useState([]);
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

  const deleteQuizSet = async (quizSetId) => {
    if (!window.confirm("Are you sure you want to delete this quiz set? This action cannot be undone.")) {
      return;
    }
    try {
      await axios.delete(apiUrl(`api/quizsets/${quizSetId}/`), { 
        headers: { Authorization: `Token ${token}` } 
      });
      setSavedSets(prev => prev.filter(set => set.id !== quizSetId));
      setSelectedSets(prev => prev.filter(set => set.id !== quizSetId));
      alert("Quiz set deleted successfully!");
    } catch (error) {
      console.error("Failed to delete quiz set:", error);
      alert("Failed to delete quiz set");
    }
  };

  return (
<div className="font-['Montserrat'] min-h-screen bg-[var(--admin-bg)] relative overflow-hidden flex">
  {/* Fixed Sidebar */}
  <div className="fixed left-0 top-0 h-screen z-[1000] max-md:-translate-x-full max-md:transition-transform max-md:duration-300">
    <AdminSidebar />
  </div>

  {/* Main Content Area */}
  <div className="ml-0 md:ml-[260px] w-full md:w-[calc(100%-260px)] min-h-screen max-h-screen overflow-y-auto overflow-x-hidden relative transition-[margin-left] duration-300">
    {/* Content Container */}
    <div className="max-w-7xl mx-auto py-4 sm:py-6 md:py-8 px-4 sm:px-6 md:px-8 relative z-10">
      <div className="bg-white rounded-lg md:rounded-2xl p-4 sm:p-6 md:p-8 shadow-xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 md:mb-6 border-b-2 border-gray-100 pb-4 gap-4">
          <h1 className="m-0 text-[var(--admin-heading)] text-2xl sm:text-3xl md:text-4xl font-bold">
            Library
          </h1>
          <div className="flex gap-3 w-full sm:w-auto">
            <button
              onClick={() => navigate("/admin")}
              className="px-4 py-2.5 rounded-lg border-2 border-[var(--admin-link)] bg-white text-[var(--admin-link)] font-semibold cursor-pointer transition-all duration-300 w-full text-sm hover:-translate-y-0.5 hover:shadow-md active:scale-95"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        {/* Saved Quiz Sets Section - List View */}
        <div className="mb-4 md:mb-6">
          <h2 className="text-gray-800 mb-4 text-xl sm:text-2xl md:text-3xl font-bold">
            Saved Quiz Sets
          </h2>
          {savedSets.length === 0 && (
            <div className="text-center py-8 md:py-12 text-gray-500 text-sm md:text-base">
              No saved quiz sets found. Create quiz sets in the Admin Panel first.
            </div>
          )}
          
          {/* List View Container */}
          <div className="space-y-3">
            {savedSets.map((quizSet) => {
              const isSelected = selectedSets.find((s) => s.id === quizSet.id);
              return (
                <div 
                  key={quizSet.id} 
                  className={`border-2 border-gray-200 rounded-lg p-4 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${
                    isSelected ? 'bg-indigo-50 border-indigo-200' : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="m-0 mb-1 text-gray-800 text-base sm:text-lg font-semibold break-words">
                        {quizSet.title}
                      </h3>
                      <p className="m-0 text-gray-600 text-sm">
                        {quizSet.questions?.length || 0} questions
                      </p>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end sm:justify-start">
                      <button
                        onClick={() => navigate(`/admin/quiz-set/${quizSet.id}/edit`)}
                        className="p-2 text-[var(--admin-button)] hover:bg-[rgba(106,17,203,0.1)] rounded-lg transition-colors"
                        title="Edit Quiz Set"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => deleteQuizSet(quizSet.id)}
                        className="p-2 text-red-500 hover:bg-[rgba(244,67,54,0.1)] rounded-lg transition-colors"
                        title="Delete Quiz Set"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Quiz Sets Section */}
        {selectedSets.length > 0 && (
          <div className="border-t-2 border-gray-100 pt-4 md:pt-6">
            <h2 className="text-gray-800 mb-4 text-xl sm:text-2xl md:text-3xl font-bold">
              Selected Quiz Sets ({selectedSets.length})
            </h2>
            <div className="space-y-3">
              {selectedSets.map((quizSet, index) => (
                <div 
                  key={quizSet.id}
                  className="border-2 border-green-500 rounded-lg p-4 bg-green-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
                >
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="bg-green-500 text-white px-2 py-1 rounded text-xs sm:text-sm font-semibold">
                      {index + 1}
                    </span>
                    <span className="font-semibold text-gray-800 text-sm sm:text-base break-words">
                      {quizSet.title}
                    </span>
                  </div>
                  <button
                    onClick={() => removeFromStart(quizSet.id)}
                    className="px-4 py-2 rounded-md border-none bg-red-500 text-white font-semibold cursor-pointer text-xs sm:text-sm transition-all duration-300 w-auto min-w-[80px] whitespace-nowrap hover:-translate-y-0.5 hover:shadow-md hover:shadow-red-200 active:scale-95"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
</div>
  );
}
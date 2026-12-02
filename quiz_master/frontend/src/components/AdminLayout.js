import React, { Suspense } from "react";
import { AnimatePresence } from "framer-motion";
import { useLocation } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import PageTransition from "./PageTransition";
import VideoLoader from "./VideoLoader";
import { AdminLayoutScopeProvider } from "../context/AdminUIContext";

/**
 * Persistent admin shell keeping AdminSidebar mounted across admin routes
 * while smoothly transitioning the workspace pane.
 */
export default function AdminLayout({ children }) {
  const location = useLocation();

  return (
    <AdminLayoutScopeProvider>
      <div className="min-h-screen bg-[#F7FAFC] flex">
        <AdminSidebar />
        <div
          className="flex-1 min-w-0 flex flex-col min-h-screen"
          style={{ overflowX: "clip" }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition
              key={location.pathname}
              className="flex-1 flex flex-col min-w-0 min-h-0"
            >
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center min-h-[60vh]">
                    <VideoLoader
                      title="Loading workspace..."
                      subtitle="Preparing your admin view"
                      fullScreen={false}
                    />
                  </div>
                }
              >
                {children}
              </Suspense>
            </PageTransition>
          </AnimatePresence>
        </div>
      </div>
    </AdminLayoutScopeProvider>
  );
}

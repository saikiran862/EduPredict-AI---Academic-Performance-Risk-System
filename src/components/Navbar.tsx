import React from "react";
import { AuthUser } from "../utils/authService";
import { GraduationCap, LogOut, User, SlidersHorizontal, BookOpen, ShieldCheck, Sparkles } from "lucide-react";

interface NavbarProps {
  currentUser: AuthUser | null;
  onLogout: () => void;
  onOpenProfile?: () => void;
  activeTab?: string;
  onSelectTab?: (tab: string) => void;
  totalStudents?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  onLogout,
  onOpenProfile,
  activeTab,
  onSelectTab,
  totalStudents
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Zone 1: Brand title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              EduPredict AI
            </span>
          </div>
        </div>

        {/* Zone 2: Navigation Links / Context Tabs */}
        {currentUser && (
          <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {currentUser.role === "STUDENT" ? (
              <>
                <button
                  onClick={() => onSelectTab && onSelectTab("dashboard")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === "dashboard"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Student Dashboard
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("whatif")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                    activeTab === "whatif"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                  What-If Simulation
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("paris")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "paris"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Adaptive Recovery System
                </button>
                <button
                  onClick={() => onOpenProfile && onOpenProfile()}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5" />
                  My Profile
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onSelectTab && onSelectTab("overview")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    activeTab === "overview"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Faculty Monitoring
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("paris")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "paris"
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Adaptive Recovery System
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("ml_model")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "ml_model"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  ML Risk Diagnostics
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("notifications_log")}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    activeTab === "notifications_log"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Parent Notification Logs
                </button>
              </>
            )}
          </nav>
        )}

        {/* Zone 3: Primary Actions & User Info */}
        <div className="flex items-center gap-3">
          {currentUser ? (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-900">{currentUser.name}</span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {currentUser.role === "STUDENT" ? `Roll: ${currentUser.id}` : currentUser.email}
                </span>
              </div>
              <button
                onClick={onLogout}
                title="Log out"
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-slate-200"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Dataset Loaded: {totalStudents || 100} Records</span>
            </div>
          )}
        </div>
      </div>
      {currentUser && (
        <div className="md:hidden border-t border-slate-100 bg-slate-50 px-3 py-2 overflow-x-auto">
          <div className="inline-flex gap-1 min-w-full">
            {currentUser.role === "STUDENT" ? (
              <>
                <button
                  onClick={() => onSelectTab && onSelectTab("dashboard")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap ${
                    activeTab === "dashboard" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("whatif")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap ${
                    activeTab === "whatif" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  What-If
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("paris")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap flex items-center gap-1 ${
                    activeTab === "paris" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Adaptive Recovery
                </button>
                <button
                  onClick={() => onOpenProfile && onOpenProfile()}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap text-slate-600"
                >
                  Profile
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onSelectTab && onSelectTab("overview")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap ${
                    activeTab === "overview" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  Monitoring
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("paris")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap flex items-center gap-1 ${
                    activeTab === "paris" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Adaptive Recovery
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("ml_model")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap ${
                    activeTab === "ml_model" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  ML Diagnostics
                </button>
                <button
                  onClick={() => onSelectTab && onSelectTab("notifications_log")}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg whitespace-nowrap ${
                    activeTab === "notifications_log" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  Notifications
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

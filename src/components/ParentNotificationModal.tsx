import React, { useState } from "react";
import { StudentAcademicRecord } from "../data/studentsDataset";
import { StudentProfileData, updateStudentProfile } from "../data/studentProfiles";
import {
  generateParentEmailContent,
  generateParentSmsContent,
  sendParentNotification,
  NotificationLog,
  getNotificationConfig,
  saveNotificationConfig
} from "../utils/notificationService";
import { identifyRiskFactors, generateRecommendations } from "../utils/mlEngine";
import {
  Mail,
  MessageSquare,
  Send,
  AlertTriangle,
  CheckCircle,
  X,
  Phone,
  Settings,
  Sparkles,
  Info
} from "lucide-react";

interface ParentNotificationModalProps {
  student: StudentAcademicRecord;
  profile: StudentProfileData;
  facultyEmail: string;
  isOpen: boolean;
  onClose: () => void;
  onNotificationSent: (log: NotificationLog) => void;
  onProfileUpdated?: (updated: StudentProfileData) => void;
}

export const ParentNotificationModal: React.FC<ParentNotificationModalProps> = ({
  student,
  profile,
  facultyEmail,
  isOpen,
  onClose,
  onNotificationSent,
  onProfileUpdated
}) => {
  if (!isOpen) return null;

  const initialEmail = generateParentEmailContent(student, profile);
  const initialSms = generateParentSmsContent(student);

  const [parentEmail, setParentEmail] = useState(profile.ParentEmail || "");
  const [parentPhone, setParentPhone] = useState(profile.ParentsMobileNumber || "");
  const [subject, setSubject] = useState(initialEmail.subject);
  const [emailBody, setEmailBody] = useState(initialEmail.body);
  const [smsBody, setSmsBody] = useState(initialSms);

  const [activeTab, setActiveTab] = useState<"compose" | "settings">("compose");
  const [sendingMode, setSendingMode] = useState<"EMAIL" | "SMS" | "BOTH" | null>(null);
  const [lastResult, setLastResult] = useState<NotificationLog | null>(null);

  // Gateway Settings
  const [config, setConfig] = useState(getNotificationConfig());
  const [settingsSaved, setSettingsSaved] = useState(false);

  const riskFactors = identifyRiskFactors(student);
  const recSummary = generateRecommendations(student);
  const internalPct = ((student.Internal_Marks_20 / 20) * 100).toFixed(1);
  const assignPct = ((student.Assignment_Marks_20 / 20) * 100).toFixed(1);

  const handleSend = (dispatchType: "EMAIL" | "SMS" | "BOTH") => {
    // Save contact updates to student profile if changed
    let updatedProfile = { ...profile };
    if (parentEmail !== profile.ParentEmail || parentPhone !== profile.ParentsMobileNumber) {
      updatedProfile = {
        ...profile,
        ParentEmail: parentEmail,
        ParentsMobileNumber: parentPhone
      };
      updateStudentProfile(updatedProfile);
      if (onProfileUpdated) onProfileUpdated(updatedProfile);
    }

    setSendingMode(dispatchType);
    const result = sendParentNotification(
      student,
      updatedProfile,
      dispatchType,
      facultyEmail,
      subject,
      emailBody,
      smsBody
    );
    setLastResult(result);
    onNotificationSent(result);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    saveNotificationConfig(config);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 my-8">
        {/* Header */}
        <div className="flex justify-between items-center pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">PARENT NOTIFICATION</h2>
                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded uppercase">
                  Faculty Exclusive
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Official academic intervention alert for {student.Name} ({student.Student_ID})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab(activeTab === "compose" ? "settings" : "compose")}
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
              title="Gateway Delivery Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Delivery Result Alert */}
        {lastResult && (
          <div className="mt-4 p-4 rounded-xl border bg-slate-50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Notification Dispatch Report:</span>
              <span className="text-[10px] text-slate-400">{lastResult.timestamp}</span>
            </div>

            {(lastResult.type === "EMAIL" || lastResult.type === "BOTH") && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email Status:
                </span>
                {lastResult.emailStatus === "SENT" ? (
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ Sent successfully ({lastResult.recipientParentEmail})
                  </span>
                ) : lastResult.emailStatus === "NOT_CONFIGURED" ? (
                  <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    ⚠ Email service not configured
                  </span>
                ) : (
                  <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    ✕ Failed: {lastResult.emailStatusMessage}
                  </span>
                )}
              </div>
            )}

            {(lastResult.type === "SMS" || lastResult.type === "BOTH") && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> SMS Status:
                </span>
                {lastResult.smsStatus === "SENT" ? (
                  <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ Sent successfully ({lastResult.recipientParentPhone})
                  </span>
                ) : lastResult.smsStatus === "NOT_CONFIGURED" ? (
                  <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    ⚠ SMS service not configured
                  </span>
                ) : (
                  <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    ✕ Failed: {lastResult.smsStatusMessage}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Compose Notification */}
        {activeTab === "compose" ? (
          <div className="mt-4 space-y-4">
            {/* Student Snapshot Info Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2 font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">Student:</span>
                  <span className="font-bold text-slate-900">{student.Name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Roll Number:</span>
                  <span className="font-bold text-slate-900">{student.Student_ID}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Risk Level:</span>
                  <span className={`font-bold uppercase ${student.Academic_Risk_Level === "High" ? "text-rose-600" : "text-amber-600"}`}>
                    {student.Academic_Risk_Level}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Current / Target GPA:</span>
                  <span className="font-bold text-slate-900">{student.GPA_10} / {student.Target_GPA}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/60 font-mono text-[11px] text-slate-600">
                <span>Attendance: <strong>{student.Attendance_Percentage}%</strong></span>
                <span>Internals: <strong>{student.Internal_Marks_20}/20</strong></span>
                <span>Assignments: <strong>{student.Assignment_Marks_20}/20</strong></span>
              </div>
            </div>

            {/* Parent Contact Verification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-indigo-50/40 rounded-xl border border-indigo-100">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Recipient Parent Email
                </label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Recipient Parent Mobile (SMS)
                </label>
                <input
                  type="tel"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="+91 9876543210"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            {/* Email Message Preview / Customizer */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-600" /> Parent Email Preview (Editable)
                </label>
                <span className="text-[10px] text-slate-400">Formal Academic Memo</span>
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full mb-1.5 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-600"
              />
              <textarea
                rows={6}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono leading-relaxed text-slate-700 focus:bg-white focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            {/* SMS Message Preview / Customizer */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" /> Parent SMS Preview (Concise)
                </label>
                <span className="text-[10px] text-slate-400 font-mono">{smsBody.length} characters</span>
              </div>
              <textarea
                rows={3}
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono leading-relaxed text-slate-700 focus:bg-white focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            {/* SEND BUTTONS SECTION */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Dispatches immediately via configured institutional gateways
              </span>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleSend("EMAIL")}
                  className="px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl border border-indigo-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  SEND EMAIL
                </button>

                <button
                  type="button"
                  onClick={() => handleSend("SMS")}
                  className="px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl border border-emerald-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SEND SMS
                </button>

                <button
                  type="button"
                  onClick={() => handleSend("BOTH")}
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-indigo-400" />
                  SEND EMAIL + SMS
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: Gateway Configuration Settings */
          <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-900 mb-1">Gateway Services Setup</p>
              <p>
                Configure the institutional notification dispatchers. If a service is turned off,
                attempts to send will report <em>"⚠ Service not configured"</em> as required.
              </p>
            </div>

            {settingsSaved && (
              <div className="p-2.5 bg-emerald-50 text-emerald-800 text-xs rounded-xl flex items-center gap-2 border border-emerald-200">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Gateway settings saved!</span>
              </div>
            )}

            <div className="space-y-3">
              {/* Email Gateway Toggle */}
              <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Institutional Email Service</span>
                  <span className="text-[11px] text-slate-500 font-mono">{config.smtpServer}</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.emailServiceEnabled}
                    onChange={(e) => setConfig({ ...config, emailServiceEnabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {/* SMS Gateway Toggle */}
              <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">SMS Gateway Provider</span>
                  <span className="text-[11px] text-slate-500 font-mono">{config.smsGatewayProvider}</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.smsServiceEnabled}
                    onChange={(e) => setConfig({ ...config, smsServiceEnabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab("compose")}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Back to Compose
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
              >
                Save Settings
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

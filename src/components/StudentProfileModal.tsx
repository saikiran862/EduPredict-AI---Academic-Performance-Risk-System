import React, { useState } from "react";
import { StudentProfileData, updateStudentProfile } from "../data/studentProfiles";
import { User, Phone, Mail, Calendar, Shield, Save, X, Check, Building, BookMarked, UserCheck } from "lucide-react";

interface StudentProfileModalProps {
  profile: StudentProfileData;
  isOpen: boolean;
  onClose: () => void;
  onProfileUpdated?: (updated: StudentProfileData) => void;
  isEditable?: boolean;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  profile,
  isOpen,
  onClose,
  onProfileUpdated,
  isEditable = true
}) => {
  if (!isOpen) return null;

  const [formData, setFormData] = useState<StudentProfileData>({ ...profile });
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentProfile(formData);
    setSavedSuccess(true);
    if (onProfileUpdated) {
      onProfileUpdated(formData);
    }
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 my-8">
        <div className="flex justify-between items-center pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Student Profile</h2>
              <p className="text-xs text-slate-500 font-mono">Roll Number: {formData.Student_ID}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedSuccess && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>Profile and parent contact details updated successfully!</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-6">
          {/* SECTION 1: PERSONAL DETAILS */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Personal Details
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Full Name</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.FullName}
                  onChange={(e) => setFormData({ ...formData, FullName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Gender</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.Gender}
                  onChange={(e) => setFormData({ ...formData, Gender: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Age</label>
                <input
                  type="number"
                  disabled={!isEditable}
                  value={formData.Age}
                  onChange={(e) => setFormData({ ...formData, Age: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Date of Birth</label>
                <input
                  type="date"
                  disabled={!isEditable}
                  value={formData.DateOfBirth}
                  onChange={(e) => setFormData({ ...formData, DateOfBirth: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Student Mobile Number</label>
                <input
                  type="tel"
                  disabled={!isEditable}
                  value={formData.MobileNumber}
                  onChange={(e) => setFormData({ ...formData, MobileNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Student Email</label>
                <input
                  type="email"
                  disabled={!isEditable}
                  value={formData.Email}
                  onChange={(e) => setFormData({ ...formData, Email: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Father's Name</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.FathersName}
                  onChange={(e) => setFormData({ ...formData, FathersName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Mother's Name</label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={formData.MothersName}
                  onChange={(e) => setFormData({ ...formData, MothersName: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-indigo-700 mb-1">
                  Parents' Mobile Number (SMS Alerts)
                </label>
                <input
                  type="tel"
                  required
                  disabled={!isEditable}
                  value={formData.ParentsMobileNumber}
                  onChange={(e) => setFormData({ ...formData, ParentsMobileNumber: e.target.value })}
                  className="w-full px-3 py-2 bg-indigo-50/50 border border-indigo-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-indigo-700 mb-1">
                  Parent Email (Official Notifications)
                </label>
                <input
                  type="email"
                  required
                  disabled={!isEditable}
                  value={formData.ParentEmail}
                  onChange={(e) => setFormData({ ...formData, ParentEmail: e.target.value })}
                  className="w-full px-3 py-2 bg-indigo-50/50 border border-indigo-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: ACADEMIC DETAILS */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-slate-700"></span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Academic Details
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Roll Number</span>
                <span className="text-xs font-bold text-slate-800 font-mono">{formData.Student_ID}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Department</span>
                <span className="text-xs font-bold text-slate-800">{formData.Department}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Academic Year</span>
                <span className="text-xs font-bold text-slate-800">{formData.Year}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Batch</span>
                <span className="text-xs font-bold text-slate-800">{formData.Batch}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Degree</span>
                <span className="text-xs font-bold text-slate-800">{formData.Degree}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Program Code</span>
                <span className="text-xs font-bold text-slate-800">{formData.ProgramCode}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Semester</span>
                <span className="text-xs font-bold text-slate-800">{formData.SemesterNumber}</span>
              </div>
              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-400 uppercase block">Section</span>
                <span className="text-xs font-bold text-slate-800">{formData.Section}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
            {isEditable && (
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Changes
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

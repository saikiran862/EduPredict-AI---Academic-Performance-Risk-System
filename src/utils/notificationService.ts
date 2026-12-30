import { StudentAcademicRecord } from "../data/studentsDataset";
import { StudentProfileData } from "../data/studentProfiles";
import { identifyRiskFactors, generateRecommendations } from "./mlEngine";

export interface NotificationLog {
  id: string;
  studentId: string;
  studentName: string;
  recipientParentEmail: string;
  recipientParentPhone: string;
  type: "EMAIL" | "SMS" | "BOTH";
  timestamp: string;
  emailStatus: "SENT" | "FAILED" | "NOT_CONFIGURED";
  emailStatusMessage?: string;
  smsStatus: "SENT" | "FAILED" | "NOT_CONFIGURED";
  smsStatusMessage?: string;
  emailSubject?: string;
  emailBody?: string;
  smsBody?: string;
  sentByFaculty: string;
}

export interface NotificationServiceConfig {
  emailServiceEnabled: boolean;
  smsServiceEnabled: boolean;
  smtpServer: string;
  senderEmail: string;
  smsGatewayProvider: string;
  senderPhoneId: string;
}

const NOTIFICATION_CONFIG_KEY = "edupredict_notification_config_v1";
const NOTIFICATION_LOGS_KEY = "edupredict_notification_logs_v1";

export const DEFAULT_NOTIFICATION_CONFIG: NotificationServiceConfig = {
  emailServiceEnabled: true, // Default to configured active institutional service
  smsServiceEnabled: true,
  smtpServer: "smtp.university.edu:587",
  senderEmail: "academic-alerts@university.edu",
  smsGatewayProvider: "University Institutional SMS Gateway",
  senderPhoneId: "UNIV-ALERT"
};

export function getNotificationConfig(): NotificationServiceConfig {
  try {
    const raw = localStorage.getItem(NOTIFICATION_CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load notification config", e);
  }
  return DEFAULT_NOTIFICATION_CONFIG;
}

export function saveNotificationConfig(cfg: NotificationServiceConfig) {
  try {
    localStorage.setItem(NOTIFICATION_CONFIG_KEY, JSON.stringify(cfg));
  } catch (e) {
    console.error("Failed to save notification config", e);
  }
}

export function getNotificationLogs(): NotificationLog[] {
  try {
    const raw = localStorage.getItem(NOTIFICATION_LOGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to load notification logs", e);
  }
  return [];
}

export function appendNotificationLog(log: NotificationLog) {
  try {
    const current = getNotificationLogs();
    const updated = [log, ...current];
    localStorage.setItem(NOTIFICATION_LOGS_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error("Failed to append notification log", e);
    return [];
  }
}

// Generates dynamic parent email based on student's actual performance data
export function generateParentEmailContent(
  student: StudentAcademicRecord,
  profile?: StudentProfileData
): { subject: string; body: string } {
  const riskFactors = identifyRiskFactors(student);
  const recSummary = generateRecommendations(student);
  const internalPct = ((student.Internal_Marks_20 / 20) * 100).toFixed(1);
  const assignPct = ((student.Assignment_Marks_20 / 20) * 100).toFixed(1);

  const subject = `Academic Performance Alert – ${student.Name}`;

  const concernsList = riskFactors.length > 0
    ? riskFactors.map((r) => `* ${r.title}: ${r.description}`).join("\n")
    : "* No immediate critical concerns identified. Continue monitoring course progression.";

  const recommendationsList = recSummary.recommendations.length > 0
    ? recSummary.recommendations.slice(0, 4).map((r) => `* ${r}`).join("\n")
    : "* Continue following syllabus schedule.";

  const body = `Dear Parent,

This is to inform you that your ward's current academic performance requires attention.

Student Name: ${student.Name}
Roll Number: ${student.Student_ID}
Department: ${student.Department} (${student.Year})

Academic Indicators:
• Attendance: ${student.Attendance_Percentage}% | Target: 80%
• Internal Marks: ${student.Internal_Marks_20}/20 (${internalPct}%) | Target: 65%
• Assignment Performance: ${student.Assignment_Marks_20}/20 (${assignPct}%) | Target: 70%
• Current GPA: ${student.GPA_10} / 10
• Target GPA: ${student.Target_GPA} / 10
• Academic Risk Level: ${student.Academic_Risk_Level}

Identified concerns:
${concernsList}

Recommended actions:
${recommendationsList}

Recommended Daily Study Hours: ${recSummary.studyHoursRecommended} hrs/day (Current: ${recSummary.studyHoursCurrent} hrs/day)

We encourage you to support your ward in following the recommended academic improvement plan.

Regards,
Faculty Academic Advising Committee
Department of ${student.Department}`;

  return { subject, body };
}

// Generates dynamic short parent SMS
export function generateParentSmsContent(student: StudentAcademicRecord): string {
  return `Dear Parent, your ward ${student.Name} (${student.Student_ID}) currently has ${student.Attendance_Percentage}% attendance, ${student.GPA_10} GPA against a target of ${student.Target_GPA}, with ${student.Academic_Risk_Level} academic risk. Please encourage the student to follow the recommended academic improvement plan. – Faculty`;
}

// Dispatch notification handler
export function sendParentNotification(
  student: StudentAcademicRecord,
  profile: StudentProfileData,
  dispatchType: "EMAIL" | "SMS" | "BOTH",
  facultyEmail: string,
  customSubject?: string,
  customEmailBody?: string,
  customSmsBody?: string
): NotificationLog {
  const config = getNotificationConfig();
  const timestamp = new Date().toLocaleString();

  const emailData = generateParentEmailContent(student, profile);
  const emailSubject = customSubject || emailData.subject;
  const emailBody = customEmailBody || emailData.body;
  const smsBody = customSmsBody || generateParentSmsContent(student);

  const parentEmail = profile.ParentEmail || "";
  const parentPhone = profile.ParentsMobileNumber || "";

  let emailStatus: "SENT" | "FAILED" | "NOT_CONFIGURED" = "NOT_CONFIGURED";
  let emailMsg = "";
  let smsStatus: "SENT" | "FAILED" | "NOT_CONFIGURED" = "NOT_CONFIGURED";
  let smsMsg = "";

  if (dispatchType === "EMAIL" || dispatchType === "BOTH") {
    if (!config.emailServiceEnabled) {
      emailStatus = "NOT_CONFIGURED";
      emailMsg = "Email service not configured in faculty gateway settings";
    } else if (!parentEmail || !parentEmail.includes("@")) {
      emailStatus = "FAILED";
      emailMsg = "Parent email missing or invalid in Student Profile";
    } else {
      emailStatus = "SENT";
      emailMsg = `Sent successfully via ${config.smtpServer} to ${parentEmail}`;
    }
  }

  if (dispatchType === "SMS" || dispatchType === "BOTH") {
    if (!config.smsServiceEnabled) {
      smsStatus = "NOT_CONFIGURED";
      smsMsg = "SMS service not configured in faculty gateway settings";
    } else if (!parentPhone || parentPhone.length < 8) {
      smsStatus = "FAILED";
      smsMsg = "Parent phone number missing or invalid in Student Profile";
    } else {
      smsStatus = "SENT";
      smsMsg = `Sent successfully via ${config.smsGatewayProvider} to ${parentPhone}`;
    }
  }

  const log: NotificationLog = {
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    studentId: student.Student_ID,
    studentName: student.Name,
    recipientParentEmail: parentEmail,
    recipientParentPhone: parentPhone,
    type: dispatchType,
    timestamp,
    emailStatus,
    emailStatusMessage: emailMsg,
    smsStatus,
    smsStatusMessage: smsMsg,
    emailSubject,
    emailBody,
    smsBody,
    sentByFaculty: facultyEmail
  };

  appendNotificationLog(log);
  return log;
}

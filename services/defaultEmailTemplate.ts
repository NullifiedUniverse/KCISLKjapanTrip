import { EmailConfig } from '../types';

export const DEFAULT_EMAIL_CONFIG: EmailConfig = {
  // SMTP Defaults (Pre-filled from user request)
  smtpHost: import.meta.env.VITE_SMTP_HOST || "smtp.gmail.com",
  smtpPort: parseInt(import.meta.env.VITE_SMTP_PORT || "465"),
  smtpUser: import.meta.env.VITE_SMTP_USER || "",
  smtpPass: import.meta.env.VITE_SMTP_PASS || "",
  senderName: import.meta.env.VITE_SENDER_NAME || "KCISLK Activity Admin",

  // Content Defaults
  subject: "日本學校交流選課結果通知",
  headerTitle: "Japan Trip Course Selection", 
  headerYear: "2026",
  greeting: "{{name}} 同學好：",
  introMessage: "您修業旅行日本學校交流的選課結果如下：\n\n社團交流課程選課結果為：{{round1_activity}}\n課後交流課程選課結果為：{{round2_club}}",
  closingMessage: "注意事項：若選到「躲避球比賽、橄欖球、乒乓球」的同學需準備『室內運動鞋』，若選到「手球、網球、田徑的同學需準備『戶外運動鞋』，此外，凡選到運動類課程皆需準備林口康橋運動服更換以進行課程體驗，謝謝您的配合！",
  footerText: "© 2026 Kang Chiao International School. This is an automated message."
};
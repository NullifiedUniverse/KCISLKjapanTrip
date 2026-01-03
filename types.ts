export enum Gender {
  Male = 'Male',
  Female = 'Female',
  Other = 'Other' // Fallback, though clubs are binary in this specific requirement
}

export interface Student {
  id: string;
  name: string;
  email: string; // Added Email field
  gender: Gender;
  round1Preferences: number[]; // Array of Activity IDs (1-4)
  round2Preferences: number[]; // Array of Club IDs (1-13)
}

export interface Round1Activity {
  id: number;
  name: string;
  chineseName?: string; // Added for localized display
  description: string;
  capacity: number; // Added capacity limit
}

export interface Round2Club {
  id: number;
  name: string;
  chineseName?: string; // Added for localized display
  description: string;
  minCapacity: number;
  maxCapacity: number; // If -1, effectively unlimited
  genderRestriction: Gender | null; // null means open to all
}

export interface Round1Result {
  activityId: number;
  studentIds: string[];
}

export interface Round2Result {
  clubId: number;
  studentIds: string[];
}

export interface PreferenceError {
  studentId: string;
  studentName: string;
  clubId: number;
  clubName: string;
  reason: string;
}

export interface SortingState {
  students: Student[];
  round1Results: Round1Result[];
  round2Results: Round2Result[];
  unassignedRound2: string[]; // IDs of students who got nothing in R2
  round2Errors: PreferenceError[]; // Tracking invalid inputs
  autoAssignedCount: number; // Number of students randomly assigned
}

// --- EMAIL SYSTEM TYPES ---

export type EmailStatus = 'idle' | 'pending' | 'sending' | 'sent' | 'failed' | 'retrying';

export interface EmailJob {
  studentId: string;
  email: string;
  name: string; // Store name directly for display simplicity
  status: EmailStatus;
  retryCount: number;
  lastError?: string;
  sentAt?: Date;
  context?: {
    round1Name: string;
    round2Name: string;
  };
}

// New Structured Configuration for the "No-Code" Editor
export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  senderName: string;
  
  subject: string;
  headerTitle: string;
  headerYear: string;
  greeting: string;
  introMessage: string; // The main text body
  closingMessage: string; // The text below cards
  footerText: string;
}

export interface ParseResult {
  students: Student[];
  round1Results: Round1Result[];
  round2Results: Round2Result[];
}
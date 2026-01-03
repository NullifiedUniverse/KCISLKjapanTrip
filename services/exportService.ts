import { Student, Round1Result, Round2Result } from '../types';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';

/**
 * Generates a CSV string organized for Google Sheets import.
 * Structure: Student Info | Round 1 Results | Round 2 Results | Allocation Metadata
 */
export const generateMasterCSV = (
  students: Student[],
  r1Results: Round1Result[],
  r2Results: Round2Result[],
  unassignedR2: string[]
): string => {
  // 1. Define Headers
  const headers = [
    "Student ID",
    "Name",
    "Gender",
    "Round 1 Activity",
    "Round 2 Club",
    "R2 Allocation Method", // "Preference #1", "Auto-Fill", etc.
    "R2 Preference Rank",   // Numeric rank (1-5) or Empty
  ];

  // 2. Build Rows
  const rows = students.map(student => {
    // --- Round 1 Lookup ---
    const r1Assignment = r1Results.find(r => r.studentIds.includes(student.id));
    const r1Name = r1Assignment 
      ? ROUND_1_ACTIVITIES.find(a => a.id === r1Assignment.activityId)?.name || "Unknown"
      : "Unsorted";

    // --- Round 2 Lookup ---
    let r2Name = "Unassigned";
    let r2Method = unassignedR2.includes(student.id) ? "No Spot Found" : "Pending";
    let r2Rank = "";

    const r2Assignment = r2Results.find(r => r.studentIds.includes(student.id));
    
    if (r2Assignment) {
      const club = ROUND_2_CLUBS.find(c => c.id === r2Assignment.clubId);
      r2Name = club?.name || "Unknown";

      // Determine how they got here
      const prefIndex = student.round2Preferences.indexOf(r2Assignment.clubId);
      
      if (prefIndex !== -1) {
        r2Method = `Preference #${prefIndex + 1}`;
        r2Rank = (prefIndex + 1).toString();
      } else {
        r2Method = "Auto-Filled (Random)";
        r2Rank = "-";
      }
    }

    // Escape fields for CSV (wrap in quotes if contains comma)
    const escape = (str: string) => `"${str.replace(/"/g, '""')}"`;

    return [
      student.id,
      escape(student.name),
      student.gender,
      escape(r1Name),
      escape(r2Name),
      r2Method,
      r2Rank
    ].join(",");
  });

  // 3. Combine with BOM for Excel/Sheets UTF-8 compatibility
  return "\ufeff" + [headers.join(","), ...rows].join("\n");
};

/**
 * Generates a CSV summarizing Club status and member lists.
 */
export const generateClubSummaryCSV = (
  students: Student[],
  r2Results: Round2Result[]
): string => {
  const headers = [
      "Club ID",
      "Club Name",
      "Gender Constraint",
      "Min Cap",
      "Max Cap",
      "Current Member Count",
      "Vacancy",
      "Status", // Full/Open/Underfilled
      "Member List (Names)",
      "Member List (IDs)"
  ];

  const rows = ROUND_2_CLUBS.map(club => {
      const result = r2Results.find(r => r.clubId === club.id);
      const assignedIds = result ? result.studentIds : [];
      const assignedStudents = assignedIds.map(id => students.find(s => s.id === id)).filter(Boolean) as Student[];
      
      // Sort students by name for the list
      assignedStudents.sort((a, b) => a.name.localeCompare(b.name));

      const names = assignedStudents.map(s => s.name).join(", ");
      const ids = assignedStudents.map(s => s.id).join(", ");
      
      const count = assignedIds.length;
      const maxCapStr = club.maxCapacity >= 9999 ? "Unlimited" : club.maxCapacity.toString();
      
      const vacancy = club.maxCapacity >= 9999 ? "-" : (club.maxCapacity - count).toString();
      
      let status = "Open";
      if (club.maxCapacity < 9999 && count >= club.maxCapacity) status = "Full";
      else if (count < club.minCapacity) status = "Below Min";

      const escape = (str: string) => `"${str.replace(/"/g, '""')}"`;

      return [
          club.id,
          escape(club.name),
          club.genderRestriction || "Any",
          club.minCapacity,
          maxCapStr,
          count,
          vacancy,
          status,
          escape(names),
          escape(ids)
      ].join(",");
  });

  return "\ufeff" + [headers.join(","), ...rows].join("\n");
};

export const downloadCSV = (content: string, filename: string) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
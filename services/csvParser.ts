import { Student, Gender, ParseResult, Round1Result, Round2Result } from '../types';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';

// Extended Mapping to handle more inputs
const GENDER_MAP: Record<string, Gender> = {
  '男': Gender.Male,
  '女': Gender.Female,
  'Male': Gender.Male,
  'Female': Gender.Female,
  'M': Gender.Male,
  'F': Gender.Female,
  'boy': Gender.Male,
  'girl': Gender.Female
};

const R1_MAP: Record<string, number> = {
  '骰子遊戲、劍玉、達摩落下遊戲..等': 1,
  '摺紙、跳繩、福笑臉遊戲、雙陸棋..等': 2,
  '無人機比賽': 3,
  '躲避球比賽': 4
};

const R2_MAP: Record<string, number> = {
  '橄欖球': 1,
  '男子手球': 2,
  '女子手球': 3,
  '男子硬式網球': 4,
  '女子硬式網球': 5,
  '劍道': 6,
  '乒乓球': 7,
  '田徑': 8,
  '天文地學': 9,
  '攝影': 10,
  '茶道': 11,
  '圍棋、將棋': 12,
  '圍棋.將棋': 12,
  '廣播': 13
};

/**
 * Robust CSV Line Splitter
 */
const splitCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuote = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuote && line[i + 1] === '"') {
        current += '"';
        i++; 
      } else {
        inQuote = !inQuote;
      }
    } else if (char === ',' && !inQuote) {
      result.push(current.trim()); 
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

const resolveId = (map: Record<string, number>, value: string): number => {
  const cleanVal = value.trim();
  if (!cleanVal) return -1;
  if (map[cleanVal]) return map[cleanVal];
  const sortedKeys = Object.keys(map).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (cleanVal.includes(key)) return map[key];
  }
  return -1; 
};

/**
 * Helper to find ID from Name (Reverse lookup for imported results)
 * Enhanced to check both English (Official) and Mapped (Chinese/Var) names
 */
const findR1IdByName = (name: string): number => {
  if (!name) return -1;
  // 1. Try Map (Chinese/Fuzzy)
  const mapId = resolveId(R1_MAP, name);
  if (mapId !== -1) return mapId;

  // 2. Try Official English Names
  const activity = ROUND_1_ACTIVITIES.find(a => a.name === name || name.includes(a.name) || a.name.includes(name));
  return activity ? activity.id : -1;
};

const findR2IdByName = (name: string): number => {
  if (!name) return -1;
  // 1. Try Map (Chinese/Fuzzy)
  const mapId = resolveId(R2_MAP, name);
  if (mapId !== -1) return mapId;

  // 2. Try Official English Names
  const club = ROUND_2_CLUBS.find(c => c.name === name || name.includes(c.name) || c.name.includes(name));
  return club ? club.id : -1;
};

export const parseCSV = (csvContent: string): ParseResult => {
  // Remove BOM if present
  const content = csvContent.replace(/^\ufeff/, '');
  const lines = content.split(/\r?\n/).filter(l => l.trim() !== '');
  
  const students: Student[] = [];
  
  // Pre-initialize results containers
  const r1Results: Round1Result[] = ROUND_1_ACTIVITIES.map(a => ({ activityId: a.id, studentIds: [] }));
  const r2Results: Round2Result[] = ROUND_2_CLUBS.map(c => ({ clubId: c.id, studentIds: [] }));

  if (lines.length === 0) return { students: [], round1Results: [], round2Results: [] };

  const headers = splitCSVLine(lines[0]);
  
  // DETECT FORMAT
  // 1. Exported Format (has "Round 1 Activity" and "Round 2 Club" headers)
  const r1ColIndex = headers.findIndex(h => h.includes("Round 1 Activity"));
  const r2ColIndex = headers.findIndex(h => h.includes("Round 2 Club"));
  const isExportedFormat = r1ColIndex !== -1 && r2ColIndex !== -1;

  let startIndex = 1; // Default skip header
  // 2. Original Google Form Format
  if (headers[0].includes('時間戳記')) {
    startIndex = 1; // It is the header
  } else if (!isExportedFormat && lines[0].includes('時間戳記')) {
     // Sometimes header is actually index 0 but logic above caught it.
  } else if (!isExportedFormat && headers.length >= 5 && findR1IdByName(headers[3]) === -1 && findR2IdByName(headers[4]) === -1) {
    // If the first line doesn't look like data (activity names not found), assume it is a header
    startIndex = 1;
  } else if (!isExportedFormat && headers.length >= 5 && (findR1IdByName(headers[3]) !== -1 || findR2IdByName(headers[4]) !== -1)) {
    // If the first line LOOKS like data (e.g. no header), start at 0
    startIndex = 0;
  }

  for (let i = startIndex; i < lines.length; i++) {
    const cols = splitCSVLine(lines[i]);
    if (cols.length < 5) continue; 

    let student: Student | null = null;
    
    // -- NEW: DETECT SPECIFIC RESULT CSV FORMAT (6 Cols: ID, Name, Gender, R1, R2, Rank) --
    // We check if Col 3 or 4 matches known Activity/Club names
    // AND Col 0 looks like an ID (not empty)
    
    // Helper to identify content type
    const c3R1 = findR1IdByName(cols[3]);
    const c3R2 = findR2IdByName(cols[3]);
    const c4R1 = findR1IdByName(cols[4]);
    const c4R2 = findR2IdByName(cols[4]);

    const hasMatch = (c3R1 !== -1 || c3R2 !== -1 || c4R1 !== -1 || c4R2 !== -1);
    const looksLikeResultRow = cols.length >= 5 && cols[0].length > 0 && hasMatch;

    if (looksLikeResultRow && !isExportedFormat) { 
        // We prioritize this if it's not the explicit "Master Export" format we generate ourselves
        const id = cols[0].trim();
        const name = cols[1].trim();
        const genderStr = cols[2].trim();
        
        // Dynamic Assignment Logic
        let r1Id = -1;
        let r2Id = -1;

        // Strategy: Deduced from Content
        // Case A: Col 3 is R1, Col 4 is R2 (Standard)
        if (c3R1 !== -1 && c4R2 !== -1) {
            r1Id = c3R1;
            r2Id = c4R2;
        } 
        // Case B: Col 3 is R2, Col 4 is R1 (Swapped)
        else if (c3R2 !== -1 && c4R1 !== -1) {
            r2Id = c3R2;
            r1Id = c4R1;
        }
        // Case C: Mixed/Partial - Try best fit
        else {
            if (c3R1 !== -1) r1Id = c3R1;
            else if (c3R2 !== -1) r2Id = c3R2;

            if (c4R1 !== -1) r1Id = c4R1;
            else if (c4R2 !== -1) r2Id = c4R2;
        }

        const gender = GENDER_MAP[genderStr] || Gender.Other;
        
        // Email: UNCAPITALIZED STUDENTID + stu.kcislk.ntpc.edu.tw
        const email = `${id.toLowerCase()}@stu.kcislk.ntpc.edu.tw`; 

        student = {
          id,
          name,
          email,
          gender,
          round1Preferences: [],
          round2Preferences: []
        };

        if (r1Id !== -1) {
             r1Results.find(r => r.activityId === r1Id)?.studentIds.push(id);
        }

        if (r2Id !== -1) {
             r2Results.find(r => r.clubId === r2Id)?.studentIds.push(id);
        }

    } else if (isExportedFormat) {
      // -- PARSE EXPORTED FORMAT --
      // Expected: ID, Name, Gender, R1 Result, R2 Result, ...
      const id = cols[0];
      const name = cols[1];
      const gender = (cols[2] as Gender) || Gender.Other;
      const r1ResultName = cols[r1ColIndex];
      const r2ResultName = cols[r2ColIndex];

      // We might not have preferences in the export, so we leave them empty or mock them
      // If the export was generated by this app, we don't strictly save raw preferences in the export 
      // unless we add them. For now, we assume if you import the Result CSV, 
      // you are doing so to View/Email, not to Re-Sort.
      
      student = {
        id,
        name,
        email: `${id.toLowerCase()}@stu.kcislk.ntpc.edu.tw`, // Updated to match new standard
        gender,
        round1Preferences: [],
        round2Preferences: []
      };

      // Populate Results
      const r1Id = findR1IdByName(r1ResultName);
      if (r1Id !== -1) {
        r1Results.find(r => r.activityId === r1Id)?.studentIds.push(id);
      }

      const r2Id = findR2IdByName(r2ResultName);
      if (r2Id !== -1) {
        r2Results.find(r => r.clubId === r2Id)?.studentIds.push(id);
      }

    } else {
      // -- PARSE RAW GOOGLE FORM --
      const email = cols[1];
      const studentId = cols[2];
      const name = cols[3];
      const genderStr = cols[4];
      const gender = GENDER_MAP[genderStr?.trim()] || Gender.Other;

      const r1Prefs: number[] = [];
      [cols[6], cols[7], cols[8], cols[9]].forEach(val => {
        if (!val) return;
        const id = resolveId(R1_MAP, val);
        if (id !== -1 && !r1Prefs.includes(id)) r1Prefs.push(id);
      });

      const r2Prefs: number[] = [];
      [cols[10], cols[11], cols[12], cols[13], cols[14]].forEach(val => {
          if (!val) return;
          const id = resolveId(R2_MAP, val);
          if (id !== -1 && !r2Prefs.includes(id)) r2Prefs.push(id);
      });

      if (studentId && name) {
        student = {
          id: studentId,
          name: name,
          email: email || `${studentId.toLowerCase()}@stu.kcislk.ntpc.edu.tw`,
          gender: gender,
          round1Preferences: r1Prefs,
          round2Preferences: r2Prefs
        };
      }
    }

    if (student) {
      students.push(student);
    }
  }

  // If we parsed raw data, results are empty (logic handles this in App.tsx)
  // If we parsed exported data, r1Results/r2Results are populated.
  return { students, round1Results: r1Results, round2Results: r2Results };
};
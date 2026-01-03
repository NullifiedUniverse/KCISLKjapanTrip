import { Student, Round1Activity, Round2Club, Round1Result, Round2Result, Gender, PreferenceError } from '../types';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';

// --- UTILS ---

/**
 * Shuffle an array using Fisher-Yates algorithm
 */
function shuffle<T>(array: T[]): T[] {
  let currentIndex = array.length,  randomIndex;
  const newArray = [...array];

  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [newArray[currentIndex], newArray[randomIndex]] = [
      newArray[randomIndex], newArray[currentIndex]];
  }

  return newArray;
}

// --- ROUND 1 LOGIC: Capacity constrained distribution with Monte Carlo Optimization ---

const R1_ITERATIONS = 1000;

// Score Weights
const WEIGHT_RANK_1 = 100_000_000;
const WEIGHT_RANK_2 = 1_000_000;
const WEIGHT_RANK_3 = 10_000;
const WEIGHT_RANK_4 = 1;

export const sortRound1 = (students: Student[]): Round1Result[] => {
  let bestResults: Round1Result[] | null = null;
  let bestScore = -1;

  // Score Calculation: Prioritize Rank 1 >> Rank 2 >> Rank 3 >> Rank 4
  const getScore = (results: Round1Result[]) => {
    let r1 = 0, r2 = 0, r3 = 0, r4 = 0;
    
    // Create a quick lookup for student preferences to avoid N^2 in score calc if possible, 
    // but with N=200 it's negligible.
    
    results.forEach(res => {
      res.studentIds.forEach(sid => {
        const student = students.find(s => s.id === sid);
        if (student) {
          const rank = student.round1Preferences.indexOf(res.activityId);
          if (rank === 0) r1++;
          else if (rank === 1) r2++;
          else if (rank === 2) r3++;
          else if (rank === 3) r4++;
        }
      });
    });

    // Lexicographical weighting
    return (r1 * WEIGHT_RANK_1) + (r2 * WEIGHT_RANK_2) + (r3 * WEIGHT_RANK_3) + (r4 * WEIGHT_RANK_4);
  };

  for (let i = 0; i < R1_ITERATIONS; i++) {
    const currentResults = runSingleRound1Sort(students);
    const currentScore = getScore(currentResults);
    
    if (currentScore > bestScore) {
      bestScore = currentScore;
      bestResults = currentResults;
    }
  }

  return bestResults || runSingleRound1Sort(students);
};

const runSingleRound1Sort = (students: Student[]): Round1Result[] => {
  // Initialize buckets
  const results: Round1Result[] = ROUND_1_ACTIVITIES.map(a => ({
    activityId: a.id,
    studentIds: []
  }));

  // Helper to get current count and cap
  const getCount = (id: number) => results.find(r => r.activityId === id)?.studentIds.length || 0;
  const getCapacity = (id: number) => ROUND_1_ACTIVITIES.find(a => a.id === id)?.capacity || 0;

  // Shuffle students first to ensure fairness in tie-breaking for popular slots
  const shuffledStudents = shuffle(students);
  const assignedStudents = new Set<string>();

  // Pass 1: Try Rank 1
  for (const student of shuffledStudents) {
    const pref = student.round1Preferences[0];
    if (getCount(pref) < getCapacity(pref)) {
      results.find(r => r.activityId === pref)?.studentIds.push(student.id);
      assignedStudents.add(student.id);
    }
  }

  // Pass 2: Try Rank 2
  for (const student of shuffledStudents) {
    if (assignedStudents.has(student.id)) continue;
    const pref = student.round1Preferences[1];
    if (getCount(pref) < getCapacity(pref)) {
      results.find(r => r.activityId === pref)?.studentIds.push(student.id);
      assignedStudents.add(student.id);
    }
  }

  // Pass 3: Try Rank 3
  for (const student of shuffledStudents) {
    if (assignedStudents.has(student.id)) continue;
    const pref = student.round1Preferences[2];
    if (getCount(pref) < getCapacity(pref)) {
      results.find(r => r.activityId === pref)?.studentIds.push(student.id);
      assignedStudents.add(student.id);
    }
  }

  // Pass 4: Try Rank 4 (Explicitly check preference before forcing random)
  for (const student of shuffledStudents) {
    if (assignedStudents.has(student.id)) continue;
    const pref = student.round1Preferences[3];
    // Check if they actually have a 4th pref and if it's open
    if (pref !== undefined && getCount(pref) < getCapacity(pref)) {
      results.find(r => r.activityId === pref)?.studentIds.push(student.id);
      assignedStudents.add(student.id);
    }
  }

  // Pass 5: Force fill remaining spots (Any open slot)
  for (const student of shuffledStudents) {
    if (assignedStudents.has(student.id)) continue;
    
    // Find the first non-full bucket
    const availableActivity = results.find(r => r.studentIds.length < getCapacity(r.activityId));
    
    if (availableActivity) {
      availableActivity.studentIds.push(student.id);
      assignedStudents.add(student.id);
    } 
  }

  return results;
};


// --- ROUND 2 LOGIC: Prioritized Lottery + Random Fill + Validation ---

export const sortRound2 = (students: Student[]): { results: Round2Result[], unassigned: string[], errors: PreferenceError[], autoAssignedCount: number } => {
  // Initialize empty results
  const results: Round2Result[] = ROUND_2_CLUBS.map(c => ({
    clubId: c.id,
    studentIds: []
  }));

  const errors: PreferenceError[] = [];
  const assignedStudentIds = new Set<string>();
  const unassignedStudentIds = new Set<string>(students.map(s => s.id));

  // Helper: check capacity
  const getResult = (id: number) => results.find(r => r.clubId === id)!;
  const isFull = (clubId: number) => {
    const club = ROUND_2_CLUBS.find(c => c.id === clubId)!;
    // Treat 9999 as effectively infinite, but usually just check logic
    if (club.maxCapacity >= 9999) return false;
    const current = getResult(clubId).studentIds.length;
    return current >= club.maxCapacity;
  };

  // Helper: check gender eligibility (returns null if valid, string reason if invalid)
  const checkEligibility = (student: Student, clubId: number): string | null => {
    const club = ROUND_2_CLUBS.find(c => c.id === clubId)!;
    if (!club.genderRestriction) return null;
    if (club.genderRestriction !== student.gender) {
      return `Gender Mismatch: Student is ${student.gender}, Club is ${club.genderRestriction} Only`;
    }
    return null;
  };

  // We process Rank 1, then Rank 2, ... up to Rank 5
  for (let rankIndex = 0; rankIndex < 5; rankIndex++) {
    // 1. Map all unassigned students to their choice for this rank
    const demands = new Map<number, Student[]>();

    for (const studentId of unassignedStudentIds) {
      const student = students.find(s => s.id === studentId)!;
      
      const choiceId = student.round2Preferences[rankIndex]; 
      
      if (!choiceId) continue; // If they didn't provide a choice for this rank

      const club = ROUND_2_CLUBS.find(c => c.id === choiceId);
      if (!club) continue; // Invalid club ID
      
      // Validation Check
      const invalidReason = checkEligibility(student, choiceId);
      if (invalidReason) {
        // Record error only for Rank 1 to avoid spamming the log for lower ranks
        if (rankIndex === 0) {
            errors.push({
                studentId: student.id,
                studentName: student.name,
                clubId: choiceId,
                clubName: club.name,
                reason: `${invalidReason} (Rank ${rankIndex + 1})`
            });
        }
        continue; 
      }
      
      // If club is full, the student is simply skipped for this rank and moves to next rank
      if (isFull(choiceId)) continue;

      if (!demands.has(choiceId)) {
        demands.set(choiceId, []);
      }
      demands.get(choiceId)?.push(student);
    }

    // 2. Sort clubs by popularity (Demand Count) descending
    const sortedClubIds = Array.from(demands.keys()).sort((a, b) => {
      const demandA = demands.get(a)?.length || 0;
      const demandB = demands.get(b)?.length || 0;
      return demandB - demandA; // Most picks first
    });

    // 3. Process each club
    for (const clubId of sortedClubIds) {
      const applicants = demands.get(clubId)!;
      const clubConfig = ROUND_2_CLUBS.find(c => c.id === clubId)!;
      const currentCount = getResult(clubId).studentIds.length;
      
      let remainingSpace = 9999;
      if (clubConfig.maxCapacity < 9999) {
          remainingSpace = clubConfig.maxCapacity - currentCount;
      }

      if (remainingSpace <= 0) continue;

      // Shuffle applicants for the lottery
      const shuffledApplicants = shuffle(applicants);

      // Select winners
      const winners = shuffledApplicants.slice(0, remainingSpace);

      // Admit winners
      winners.forEach(w => {
        getResult(clubId).studentIds.push(w.id);
        assignedStudentIds.add(w.id);
        unassignedStudentIds.delete(w.id);
      });
    }
  }

  // --- AUTO ASSIGN LOGIC ---
  // For students still unassigned, put them in ANY club that fits constraints and has space.
  
  let autoAssignedCount = 0;
  
  // Create a randomized list of unassigned students to be fair
  const remainingStudents = shuffle(Array.from(unassignedStudentIds).map(id => students.find(s => s.id === id)!));

  for (const student of remainingStudents) {
      // Find all eligible clubs with space
      const eligibleClubs = ROUND_2_CLUBS.filter(club => {
          // Check Gender
          if (checkEligibility(student, club.id) !== null) return false;
          
          // Check Space
          const currentCount = getResult(club.id).studentIds.length;
          if (club.maxCapacity >= 9999) return true; // Unlimited
          return currentCount < club.maxCapacity;
      });

      if (eligibleClubs.length > 0) {
          // Pick a random eligible club
          const randomClub = eligibleClubs[Math.floor(Math.random() * eligibleClubs.length)];
          getResult(randomClub.id).studentIds.push(student.id);
          
          assignedStudentIds.add(student.id);
          unassignedStudentIds.delete(student.id);
          autoAssignedCount++;
      }
  }

  return {
    results,
    unassigned: Array.from(unassignedStudentIds),
    errors,
    autoAssignedCount
  };
};
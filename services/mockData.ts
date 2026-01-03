import { Student, Gender } from '../types';
import { ROUND_1_ACTIVITIES, ROUND_2_CLUBS } from '../constants';

// Extended name lists for better variety with 200+ students
const FIRST_NAMES = [
  "Haruto", "Riku", "Sota", "Yuto", "Haruki", "Koki", "Yuma", "Minato", "Ren", "Kaito", 
  "Sora", "Taiki", "Hiroto", "Yamato", "Kaede", "Yusuke", "Kenta", "Sho", "Ryota", "Kazuki",
  "Hina", "Yua", "Mio", "Koharu", "Mei", "Sakura", "Ema", "Yui", "Aoi", "Rin", 
  "Tsumugi", "Akari", "Hana", "Himari", "Ichika", "Sara", "Niko", "Suzu", "Rio", "Noa",
  "Akira", "Ben", "Chihiro", "Daiki", "Emi", "Fumiko", "Gen", "Isamu", "Jun", "Kenji", 
  "Mai", "Nao", "Osamu", "Takeshi", "Zen", "Yuki", "Hikari", "Kaori", "Mari", "Noriko"
];

const LAST_NAMES = [
  "Sato", "Suzuki", "Takahashi", "Tanaka", "Watanabe", "Ito", "Yamamoto", "Nakamura", "Kobayashi", "Kato", 
  "Yoshida", "Yamada", "Sasaki", "Yamaguchi", "Matsumoto", "Inoue", "Kimura", "Hayashi", "Shimizu", "Yamazaki", 
  "Mori", "Abe", "Ikeda", "Hashimoto", "Yamashita", "Ishikawa", "Nakajima", "Maeda", "Fujita", "Ogawa",
  "Goto", "Okada", "Hasegawa", "Murakami", "Kondo", "Ishii", "Saito", "Sakamoto", "Endo", "Aoki"
];

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleArray<T>(array: T[]): T[] {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
}

export const generateMockStudents = (count: number = 160): Student[] => {
  const students: Student[] = [];
  
  for (let i = 0; i < count; i++) {
    // Roughly 52/48 split
    const gender = Math.random() > 0.48 ? Gender.Male : Gender.Female; 
    
    const firstName = FIRST_NAMES[randomInt(0, FIRST_NAMES.length - 1)];
    const lastName = LAST_NAMES[randomInt(0, LAST_NAMES.length - 1)];

    // Generate strict 1-4 preferences for Round 1
    const r1Prefs = shuffleArray(ROUND_1_ACTIVITIES.map(a => a.id));

    // Generate 1-5 preferences for Round 2
    // Introduce 15% chance of "lazy/random" input which might include invalid gender picks
    // This allows us to demonstrate the error picking capability
    const allowInvalid = Math.random() < 0.15; 
    let r2Prefs: number[] = [];

    if (allowInvalid) {
        // Just shuffle all and take 5, likely to have gender conflicts if specific gender
        r2Prefs = shuffleArray(ROUND_2_CLUBS.map(c => c.id)).slice(0, 5);
    } else {
        // Strict filtering for valid inputs
        const eligibleClubs = ROUND_2_CLUBS.filter(c => !c.genderRestriction || c.genderRestriction === gender);
        r2Prefs = shuffleArray(eligibleClubs.map(c => c.id)).slice(0, 5);
    }

    const id = `S-${1001 + i}`;

    students.push({
      id,
      name: `${lastName} ${firstName}`,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@student.school.jp`,
      gender,
      round1Preferences: r1Prefs,
      round2Preferences: r2Prefs
    });
  }

  return students;
};
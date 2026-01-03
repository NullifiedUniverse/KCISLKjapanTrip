import { Round1Activity, Round2Club, Gender } from './types';

// Round 1 Activities (Fixed caps: 40, 40, 40, 47)
export const ROUND_1_ACTIVITIES: Round1Activity[] = [
  { id: 1, name: "Traditional Games", chineseName: "骰子遊戲、劍玉、達摩落下遊戲..等", description: "Dice games, Kendama, Daruma Drop, etc.", capacity: 40 },
  { id: 2, name: "Paper & Movement", chineseName: "摺紙、跳繩、福笑臉遊戲、雙陸棋..等", description: "Origami, Jump Rope, Fukuwarai, Sugoroku, etc.", capacity: 40 },
  { id: 3, name: "Drone Racing", chineseName: "無人機比賽", description: "Drone competition", capacity: 40 },
  { id: 4, name: "Dodgeball", chineseName: "躲避球比賽", description: "Dodgeball competition", capacity: 47 },
];

// Round 2 Clubs (Complex constraints based on image)
// Note: Unlimited capacity is represented by a high number (e.g., 9999) for algorithmic simplicity.
export const ROUND_2_CLUBS: Round2Club[] = [
  { 
    id: 1, 
    name: "Rugby", 
    chineseName: "橄欖球",
    description: "Requires sportswear/shoes", 
    minCapacity: 10, 
    maxCapacity: 20, 
    genderRestriction: null 
  },
  { 
    id: 2, 
    name: "Men's Handball", 
    chineseName: "男子手球",
    description: "Outdoor shoes required", 
    minCapacity: 0, 
    maxCapacity: 9999, // Unlimited
    genderRestriction: Gender.Male 
  },
  { 
    id: 3, 
    name: "Women's Handball", 
    chineseName: "女子手球",
    description: "Outdoor shoes required", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: Gender.Female 
  },
  { 
    id: 4, 
    name: "Men's Hard Tennis", 
    chineseName: "男子硬式網球",
    description: "May be cancelled due to weather", 
    minCapacity: 0, 
    maxCapacity: 5, 
    genderRestriction: Gender.Male 
  },
  { 
    id: 5, 
    name: "Women's Hard Tennis", 
    chineseName: "女子硬式網球",
    description: "May be cancelled due to weather", 
    minCapacity: 0, 
    maxCapacity: 5, 
    genderRestriction: Gender.Female 
  },
  { 
    id: 6, 
    name: "Kendo", 
    chineseName: "劍道",
    description: "Requires sportswear", 
    minCapacity: 0, 
    maxCapacity: 15, 
    genderRestriction: null 
  },
  { 
    id: 7, 
    name: "Ping Pong", 
    chineseName: "乒乓球",
    description: "Indoor shoes required", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: null 
  },
  { 
    id: 8, 
    name: "Track & Field", 
    chineseName: "田徑",
    description: "Outdoor shoes required", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: null 
  },
  { 
    id: 9, 
    name: "Astronomy/Geography", 
    chineseName: "天文地學",
    description: "Regular activities", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: null 
  },
  { 
    id: 10, 
    name: "Photography", 
    chineseName: "攝影",
    description: "Shooting at nearby temple", 
    minCapacity: 0, 
    maxCapacity: 9999, // Unlimited
    genderRestriction: null 
  },
  { 
    id: 11, 
    name: "Tea Ceremony", 
    chineseName: "茶道",
    description: "No English explanation available", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: null 
  },
  { 
    id: 12, 
    name: "Go / Shogi", 
    chineseName: "圍棋、將棋",
    description: "Board games", 
    minCapacity: 0, 
    maxCapacity: 6, 
    genderRestriction: null 
  },
  { 
    id: 13, 
    name: "Broadcast", 
    chineseName: "廣播",
    description: "Broadcasting experience", 
    minCapacity: 0, 
    maxCapacity: 10, 
    genderRestriction: null 
  },
];
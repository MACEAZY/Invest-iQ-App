// Game rules — one place to tune the economy.
export const RULES = {
  perWin: 200, // ₦ per correct answer
  spinCost: 50, // ₦ per spin once the free spins are used — lost on a wrong answer
  dailyCap: 1500, // ₦ max spin winnings per day (Genius level not capped)
  freeSpins: 4, // free spins per day
  stake: 1000, // Genius stake
  geniusWin: 1500, // Genius payout for 3/3
  qTime: 8, // seconds to answer each question
  minWithdraw: 1000,
};

export type Q = { q: string; o: string[]; a: number; cat: 'Nigeria' | 'Science' | 'World' };

export const QUESTIONS: Q[] = [
  { q: 'Which is the longest river in Nigeria?', o: ['Niger', 'Benue', 'Ogun', 'Cross River'], a: 0, cat: 'Nigeria' },
  { q: 'What is the capital of Nigeria?', o: ['Lagos', 'Abuja', 'Kano', 'Ibadan'], a: 1, cat: 'Nigeria' },
  { q: 'In what year did Nigeria gain independence?', o: ['1957', '1963', '1960', '1966'], a: 2, cat: 'Nigeria' },
  { q: 'What is the chemical symbol for gold?', o: ['Gd', 'Go', 'Ag', 'Au'], a: 3, cat: 'Science' },
  { q: 'Which planet is known as the Red Planet?', o: ['Mars', 'Venus', 'Jupiter', 'Mercury'], a: 0, cat: 'Science' },
  { q: 'How many states does Nigeria have?', o: ['30', '36', '37', '34'], a: 1, cat: 'Nigeria' },
  { q: 'Which is the largest ocean on Earth?', o: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], a: 2, cat: 'World' },
  { q: 'Who wrote “Things Fall Apart”?', o: ['Wole Soyinka', 'Chimamanda Adichie', 'Ben Okri', 'Chinua Achebe'], a: 3, cat: 'Nigeria' },
  { q: 'What is the hardest natural substance?', o: ['Diamond', 'Quartz', 'Iron', 'Granite'], a: 0, cat: 'Science' },
  { q: 'What is the smaller unit of the naira called?', o: ['Cent', 'Kobo', 'Pesewa', 'Shilling'], a: 1, cat: 'Nigeria' },
  { q: 'Which is the largest planet in our solar system?', o: ['Saturn', 'Neptune', 'Jupiter', 'Earth'], a: 2, cat: 'Science' },
  { q: 'Which gas do plants take in for photosynthesis?', o: ['Oxygen', 'Nitrogen', 'Hydrogen', 'Carbon dioxide'], a: 3, cat: 'Science' },
  { q: 'Who was the first African to win the Nobel Prize in Literature?', o: ['Wole Soyinka', 'Chinua Achebe', 'Naguib Mahfouz', 'Nadine Gordimer'], a: 0, cat: 'Nigeria' },
  { q: 'How many players does a football team have on the pitch?', o: ['10', '11', '12', '9'], a: 1, cat: 'World' },
  { q: 'In computing, what does “CPU” stand for?', o: ['Central Power Unit', 'Computer Processing Utility', 'Central Processing Unit', 'Core Program Unit'], a: 2, cat: 'Science' },
  { q: 'What is the highest mountain in Africa?', o: ['Mount Kenya', 'Mount Elgon', 'Mount Stanley', 'Mount Kilimanjaro'], a: 3, cat: 'World' },
  { q: 'At sea level, water boils at what temperature (°C)?', o: ['100', '90', '120', '80'], a: 0, cat: 'Science' },
  { q: 'Which Nigerian city is known as the “Coal City”?', o: ['Jos', 'Enugu', 'Kaduna', 'Owerri'], a: 1, cat: 'Nigeria' },
  { q: 'Which organ pumps blood around the body?', o: ['Lungs', 'Liver', 'Heart', 'Kidney'], a: 2, cat: 'Science' },
  { q: 'What is the smallest prime number?', o: ['0', '1', '3', '2'], a: 3, cat: 'Science' },
  { q: 'Which is the most populous country in Africa?', o: ['Nigeria', 'Egypt', 'Ethiopia', 'DR Congo'], a: 0, cat: 'World' },
  { q: 'Water freezes at what temperature (°F)?', o: ['0', '32', '100', '212'], a: 1, cat: 'Science' },
  { q: 'What colours are on the Nigerian flag?', o: ['Green and yellow', 'Red and white', 'Green and white', 'Green, white and red'], a: 2, cat: 'Nigeria' },
  { q: 'Which is the largest hot desert in the world?', o: ['Kalahari', 'Gobi', 'Namib', 'Sahara'], a: 3, cat: 'World' },
  { q: 'How many continents are there?', o: ['7', '5', '6', '8'], a: 0, cat: 'World' },
  { q: 'Who painted the Mona Lisa?', o: ['Michelangelo', 'Leonardo da Vinci', 'Raphael', 'Picasso'], a: 1, cat: 'World' },
  { q: 'What is the main language spoken in Brazil?', o: ['Spanish', 'English', 'Portuguese', 'French'], a: 2, cat: 'World' },
  { q: 'What is the square root of 144?', o: ['14', '11', '13', '12'], a: 3, cat: 'Science' },
  { q: 'Which state is nicknamed the “Centre of Excellence”?', o: ['Lagos', 'Oyo', 'Rivers', 'Abuja FCT'], a: 0, cat: 'Nigeria' },
  { q: 'How many minutes are in one day?', o: ['1,200', '1,440', '1,600', '2,400'], a: 1, cat: 'Science' },
];

export const CATS = ['General Knowledge', 'Nigeria', 'Science', 'World'] as const;
export const CAT_SUB = ['All 30 questions', 'History, places & people', 'Space, bodies & numbers', 'Geography, art & sport'];

export const questionFor = (num: number, cat: number): Q => {
  const pool = cat === 0 ? QUESTIONS : QUESTIONS.filter((q) => q.cat === CATS[cat]);
  return pool[num % pool.length];
};

export const AVATARS = [
  require('../assets/av/1.jpg'),
  require('../assets/av/2.jpg'),
  require('../assets/av/3.jpg'),
  require('../assets/av/4.jpg'),
  require('../assets/av/5.jpg'),
  require('../assets/av/6.jpg'),
  require('../assets/av/7.jpg'),
  require('../assets/av/8.jpg'),
  require('../assets/av/9.jpg'),
];
export const ME_AVATAR = 7;

// Sample players for the prototype leaderboard
const PEOPLE: [string, number | null][] = [
  ['Amaka Obi', 0], ['Chidi Nwosu', 1], ['Funmi Bakare', 2], ['Tunde Ojo', 3], ['Zainab Bello', 4],
  ['Emeka Eze', 5], ['Kemi Alade', 6], ['Ada Okafor', 8], ['Seun Lawal', null], ['Ifeoma Uche', null],
  ['Yusuf Garba', null], ['Bola Ade', null], ['Ngozi Ike', null], ['Femi Oke', null], ['Halima Sani', null],
  ['Kunle Ayo', null], ['Ruth Edet', null], ['Musa Dauda', null], ['Dayo Fash', null], ['Chioma Udo', null],
];
export type Player = { name: string; av: number | string | null; v: number; mv: number; acc: number; me?: boolean };
const board = (base: number, k: number): Player[] =>
  PEOPLE.map(([name, av], i) => ({
    name, av,
    v: Math.round((base * Math.pow(k, i) * (1 - ((i * 7) % 5) / 100)) / 50) * 50,
    mv: ((i * 5) % 7) - 3,
    acc: 60 + ((i * 13) % 35),
  }));
export const BOARDS = { today: board(6000, 0.9), week: board(41500, 0.88), all: board(386000, 0.85) };

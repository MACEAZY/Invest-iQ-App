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

// Trivia questions and their answers live on the server (table trivia_questions) so they can't be read from the app.

export const CATS = ['General Knowledge', 'Nigeria', 'Science', 'World'] as const;
export const CAT_SUB = ['All 30 questions', 'History, places & people', 'Space, bodies & numbers', 'Geography, art & sport'];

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

export type Player = { name: string; av: number | string | null; v: number; acc: number; me?: boolean };

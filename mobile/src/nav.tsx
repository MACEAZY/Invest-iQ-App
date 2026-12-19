import React, { createContext, useContext } from 'react';
import type { Tab } from './ui';

export type Route =
  | { name: 'upload'; code?: string; kind?: 'pdf' | 'slides' | 'photos' }
  | { name: 'deck'; id: string }
  | { name: 'practice'; id: string; topic?: string; reviewId?: string }
  | { name: 'cards'; id: string }
  | { name: 'guide'; id: string }
  | { name: 'tutor'; id?: string }
  | { name: 'notes'; id: string; page: number }
  | { name: 'review'; id: string }
  | { name: 'courses' }
  | { name: 'allCourses' }
  | { name: 'profile' }
  | { name: 'board' } // Leaderboard, opened from Profile's all-time rank
  | { name: 'history' }; // Wallet history, opened from Profile's total earned

export type Nav = {
  push: (r: Route) => void;
  replace: (r: Route) => void;
  pop: () => void;
  home: (tab?: Tab) => void; // clear the stack and switch tab
};
export const NavCtx = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(NavCtx);

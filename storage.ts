import { AppData, AppSettings } from '../types';

const STORAGE_KEY = 'bonus_tracker_data';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  animationsEnabled: true,
  maxBonusLimit: 10,
  bonusIncrements: [1, 2, 5],
  enabledCategories: ['participation', 'homework', 'behavior', 'quiz'],
  notificationsEnabled: true,
  reminderTime: '16:00',
  smartReminders: true,
  soundEnabled: true,
  soundType: 'ding',
};

export const loadData = (): AppData => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      console.error('Failed to parse stored data', e);
    }
  }
  return {
    classes: [],
    settings: DEFAULT_SETTINGS,
    user: null,
  };
};

export const saveData = (data: AppData) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

/* =========================================================
   storage.js
   Everything about saving/loading data lives here.
   We use the browser's localStorage, so no backend is needed
   to try the app. Swap this file for Firebase calls later
   (see README "Connecting Firebase" section) without touching
   any other file, as long as you keep the same function names.
   ========================================================= */

const STORAGE_KEYS = {
  profile: 'lifetrack_profile',
  habits: 'lifetrack_habits',
  days: 'lifetrack_days',
  settings: 'lifetrack_settings'
};

// ---- generic helpers ----
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('Storage read error for', key, e);
    return fallback;
  }
}
function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---- profile ----
function getProfile() {
  return readJSON(STORAGE_KEYS.profile, {
    name: '', age: '', height: '', weight: '', targetWeight: '',
    goalDuration: '3', weightLog: []
  });
}
function saveProfile(profile) {
  writeJSON(STORAGE_KEYS.profile, profile);
}

// ---- habits (definitions, not daily completion) ----
function getHabits() {
  return readJSON(STORAGE_KEYS.habits, []);
}
function saveHabits(habits) {
  writeJSON(STORAGE_KEYS.habits, habits);
}

// ---- settings (theme, AI provider/key) ----
function getSettings() {
  return readJSON(STORAGE_KEYS.settings, { theme: 'light', aiProvider: 'none', aiApiKey: '' });
}
function saveSettings(settings) {
  writeJSON(STORAGE_KEYS.settings, settings);
}

// ---- per-day records ----
// All days are stored in one object keyed by 'YYYY-MM-DD' for easy lookups.
function getAllDays() {
  return readJSON(STORAGE_KEYS.days, {});
}
function saveAllDays(days) {
  writeJSON(STORAGE_KEYS.days, days);
}

function todayKey() {
  return formatDateKey(new Date());
}
function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function emptyDay(dateKey) {
  return {
    date: dateKey,
    prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
    quran: { read: false, surah: '', pages: 0 },
    habits: {},
    water: { glasses: 0, goal: 8 },
    sleep: { sleepTime: '', wakeTime: '', hours: 0 },
    workouts: [],
    steps: 0,
    food: { breakfast: [], lunch: [], dinner: [], snacks: [] }
  };
}

// Returns the record for a given date key, creating a fresh one if missing.
// Carries forward the water goal from the most recent day so users don't
// have to re-enter it daily.
function getDay(dateKey) {
  const days = getAllDays();
  if (!days[dateKey]) {
    const fresh = emptyDay(dateKey);
    const keys = Object.keys(days).sort();
    if (keys.length) {
      const last = days[keys[keys.length - 1]];
      fresh.water.goal = last.water.goal || 8;
    }
    days[dateKey] = fresh;
    saveAllDays(days);
  }
  return days[dateKey];
}

function saveDay(dateKey, dayData) {
  const days = getAllDays();
  days[dateKey] = dayData;
  saveAllDays(days);
}

// Returns an array of the last n day records ending today, oldest first.
// Missing days are filled with empty placeholders so charts stay aligned.
function getLastNDays(n) {
  const days = getAllDays();
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = formatDateKey(d);
    out.push(days[key] || emptyDay(key));
  }
  return out;
}

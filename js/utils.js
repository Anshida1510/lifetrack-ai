/* =========================================================
   utils.js — calculations and small pure helper functions
   ========================================================= */

function calcBMI(weightKg, heightCm) {
  if (!weightKg || !heightCm) return null;
  const h = heightCm / 100;
  return +(weightKg / (h * h)).toFixed(1);
}

function bmiCategory(bmi) {
  if (bmi == null) return { label: 'Add your height and weight', pct: 0 };
  if (bmi < 18.5) return { label: 'Underweight', pct: mapRange(bmi, 10, 18.5, 2, 25) };
  if (bmi < 25) return { label: 'Normal weight', pct: mapRange(bmi, 18.5, 25, 25, 50) };
  if (bmi < 30) return { label: 'Overweight', pct: mapRange(bmi, 25, 30, 50, 75) };
  return { label: 'Obese', pct: mapRange(bmi, 30, 40, 75, 98) };
}
function mapRange(v, inMin, inMax, outMin, outMax) {
  const t = Math.max(0, Math.min(1, (v - inMin) / (inMax - inMin)));
  return outMin + t * (outMax - outMin);
}

// Very rough estimate: MET-based calorie burn per minute of generic exercise.
// Duration is optional — if it's missing we fall back to a sets×reps estimate.
// Beginner-friendly approximation, not medical advice.
function estimateWorkoutCalories(durationSeconds, sets, reps) {
  if (durationSeconds && durationSeconds > 0) {
    const durationMin = durationSeconds / 60;
    const MET = 5; // moderate general exercise
    const weight = (getProfile().weight || 65);
    return Math.round(MET * 3.5 * weight / 200 * durationMin);
  }
  if (sets && reps) {
    return Math.round(sets * reps * 0.4); // rough per-rep estimate
  }
  return 0;
}

// Formats a duration given in seconds as something readable, e.g. "20m",
// "45s", or "3m 15s". Returns '' for 0/empty so it can be hidden in the UI.
function formatDuration(totalSeconds) {
  const s = Math.round(totalSeconds || 0);
  if (!s) return '';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}s`;
  if (rem === 0) return `${m}m`;
  return `${m}m ${rem}s`;
}

function totalWorkoutDurationSeconds(workouts) {
  return workouts.reduce((sum, w) => sum + (w.durationSeconds || 0), 0);
}

// Very rough calorie estimate per food item, used only when the user
// doesn't type in a calorie number themselves.
function estimateFoodCalories(name) {
  const n = (name || '').toLowerCase();
  const table = [
    [/egg/, 78], [/rice/, 200], [/bread|toast|roti|chapati/, 120],
    [/banana/, 105], [/apple/, 95], [/chicken/, 250], [/fish/, 200],
    [/salad/, 90], [/milk|tea|coffee/, 60], [/juice/, 110],
    [/nuts|almond/, 170], [/chocolate|sweet|sugar/, 220], [/vegetable|veg/, 80],
    [/dal|lentil/, 150], [/biryani/, 400], [/pizza/, 285], [/burger/, 350],
    [/noodles|pasta/, 220]
  ];
  for (const [re, cal] of table) if (re.test(n)) return cal;
  return 150; // generic default guess
}

function sleepHours(sleepTime, wakeTime) {
  if (!sleepTime || !wakeTime) return 0;
  const [sh, sm] = sleepTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  let start = sh * 60 + sm;
  let end = wh * 60 + wm;
  if (end <= start) end += 24 * 60; // crosses midnight
  return +((end - start) / 60).toFixed(2);
}

function formatHoursMinutes(hoursDecimal) {
  const h = Math.floor(hoursDecimal);
  const m = Math.round((hoursDecimal - h) * 60);
  return `${h}h ${m}m`;
}

// Streak = consecutive days (ending today) where a given habit id was checked true.
function habitStreak(habitId) {
  const days = getAllDays();
  let streak = 0;
  const now = new Date();
  for (let i = 0; i < 3650; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = formatDateKey(d);
    const rec = days[key];
    if (rec && rec.habits && rec.habits[habitId]) streak++;
    else break;
  }
  return streak;
}

function habitCompletionPercent(dayRecord, habits) {
  if (!habits.length) return 0;
  const done = habits.filter(h => dayRecord.habits[h.id]).length;
  return Math.round((done / habits.length) * 100);
}

function prayerCompletionCount(dayRecord) {
  return Object.values(dayRecord.prayers).filter(Boolean).length;
}

// Combines several signals into one 0-100 "daily progress score".
function dailyProgressScore(dayRecord, habits) {
  const habitPct = habitCompletionPercent(dayRecord, habits) / 100;
  const prayerPct = prayerCompletionCount(dayRecord) / 5;
  const waterPct = dayRecord.water.goal ? Math.min(1, dayRecord.water.glasses / dayRecord.water.goal) : 0;
  const workoutPct = dayRecord.workouts.length ? 1 : 0;
  const sleepPct = dayRecord.sleep.hours ? Math.min(1, dayRecord.sleep.hours / 8) : 0;
  const weights = { habitPct: 0.3, prayerPct: 0.3, waterPct: 0.15, workoutPct: 0.15, sleepPct: 0.1 };
  const score = habitPct * weights.habitPct + prayerPct * weights.prayerPct +
    waterPct * weights.waterPct + workoutPct * weights.workoutPct + sleepPct * weights.sleepPct;
  return Math.round(score * 100);
}

function totalFoodCalories(food) {
  const all = [...food.breakfast, ...food.lunch, ...food.dinner, ...food.snacks];
  return all.reduce((sum, item) => sum + (item.calories || 0), 0);
}

function totalWorkoutCalories(workouts) {
  return workouts.reduce((sum, w) => sum + (w.calories || 0), 0);
}

function niceDate(date) {
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

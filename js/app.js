/* =========================================================
   app.js — wires everything together: navigation, rendering,
   and all the button/input event listeners.
   ========================================================= */

let calendarViewDate = new Date(); // month currently shown in the habit calendar

document.addEventListener('DOMContentLoaded', () => {
  applySettingsOnLoad();
  initNav();
  initThemeToggle();
  document.getElementById('todayDate').textContent = niceDate(new Date());

  initProfileTab();
  initPrayerTab();
  initHabitsTab();
  initFitnessTab();
  initFoodTab();
  initWaterTab();
  initSleepTab();
  initAiTab();

  renderEverything();
});

/* ---------------- Navigation ---------------- */
function initNav() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
      document.getElementById('sidenav').classList.remove('open');
      if (btn.dataset.tab === 'analytics') renderAnalyticsCharts();
      if (btn.dataset.tab === 'prayer') renderPrayerWeekChart();
      if (btn.dataset.tab === 'dashboard') renderEverything();
    });
  });
  document.getElementById('navToggle').addEventListener('click', () => {
    document.getElementById('sidenav').classList.toggle('open');
  });
}

function initThemeToggle() {
  const btn = document.getElementById('themeToggle');
  btn.addEventListener('click', () => {
    const settings = getSettings();
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings(settings);
    applyTheme(settings.theme);
    renderEverything(); // charts need re-render to pick up new colors
  });
}
function applyTheme(theme) {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  document.getElementById('themeToggle').textContent = theme === 'dark' ? '☀️' : '🌙';
}
function applySettingsOnLoad() {
  const settings = getSettings();
  applyTheme(settings.theme);
  document.getElementById('aiProvider').value = settings.aiProvider || 'none';
  document.getElementById('aiApiKey').value = settings.aiApiKey || '';
}

/* ---------------- Master render ---------------- */
function renderEverything() {
  const day = getDay(todayKey());
  const habits = getHabits();
  const profile = getProfile();

  renderDashboard(day, habits, profile);
  renderPrayerList(day);
  renderHabitChecklist(day, habits);
  renderCalendar();
  renderWorkoutList(day);
  renderMealBreakdown(day);
  renderWaterVisual(day);
  renderSleepInfo(day);
  loadProfileForm(profile);
  updateBMIDisplay(profile);
}

/* ---------------- Dashboard ---------------- */
function renderDashboard(day, habits, profile) {
  document.getElementById('dashName').textContent = profile.name || 'friend';

  const score = dailyProgressScore(day, habits);
  document.getElementById('statProgress').textContent = score + '%';
  document.getElementById('fillProgress').style.width = score + '%';

  const habitPct = habitCompletionPercent(day, habits);
  document.getElementById('statHabits').textContent = habitPct + '%';
  document.getElementById('fillHabits').style.width = habitPct + '%';

  const prayerCount = prayerCompletionCount(day);
  document.getElementById('statPrayers').textContent = `${prayerCount}/5`;
  document.getElementById('fillPrayers').style.width = (prayerCount / 5 * 100) + '%';

  document.getElementById('statWorkout').textContent = day.workouts.length ? `${day.workouts.length} logged` : 'None yet';

  document.getElementById('statWater').textContent = `${day.water.glasses}/${day.water.goal} glasses`;
  document.getElementById('fillWater').style.width = Math.min(100, (day.water.glasses / (day.water.goal || 1)) * 100) + '%';

  document.getElementById('statSteps').textContent = (day.steps || 0).toLocaleString();
  document.getElementById('statCalIn').textContent = totalFoodCalories(day.food) + ' kcal';
  document.getElementById('statCalOut').textContent = totalWorkoutCalories(day.workouts) + ' kcal';
  document.getElementById('statSleep').textContent = formatHoursMinutes(day.sleep.hours || 0);

  document.getElementById('dashAiNote').textContent = dashboardAiNote(day, habits, profile);

  renderDayArc(day);
}

/* ---------------- Profile ---------------- */
function initProfileTab() {
  document.getElementById('saveProfile').addEventListener('click', () => {
    const profile = getProfile();
    profile.name = document.getElementById('pName').value.trim();
    profile.age = document.getElementById('pAge').value;
    profile.height = +document.getElementById('pHeight').value || '';
    profile.weight = +document.getElementById('pWeight').value || '';
    profile.targetWeight = +document.getElementById('pTarget').value || '';
    profile.goalDuration = document.getElementById('pDuration').value;
    saveProfile(profile);
    updateBMIDisplay(profile);
    renderDashboard(getDay(todayKey()), getHabits(), profile);
  });
}
function loadProfileForm(profile) {
  document.getElementById('pName').value = profile.name || '';
  document.getElementById('pAge').value = profile.age || '';
  document.getElementById('pHeight').value = profile.height || '';
  document.getElementById('pWeight').value = profile.weight || '';
  document.getElementById('pTarget').value = profile.targetWeight || '';
  document.getElementById('pDuration').value = profile.goalDuration || '3';
}
function updateBMIDisplay(profile) {
  const bmi = calcBMI(profile.weight, profile.height);
  const cat = bmiCategory(bmi);
  document.getElementById('bmiValue').textContent = bmi ?? '—';
  document.getElementById('bmiCategory').textContent = cat.label;
  document.getElementById('bmiMarker').style.left = cat.pct + '%';
}

/* ---------------- Prayer ---------------- */
function initPrayerTab() {
  document.getElementById('quranRead').addEventListener('change', saveQuran);
  document.getElementById('quranSurah').addEventListener('change', saveQuran);
  document.getElementById('quranPages').addEventListener('change', saveQuran);
}
function renderPrayerList(day) {
  const list = document.getElementById('prayerList');
  list.innerHTML = PRAYER_ORDER.map(id => `
    <div class="prayer-item ${day.prayers[id] ? 'done' : ''}" data-prayer="${id}">
      <span class="p-name">${PRAYER_LABELS[id]}</span>
      <button class="prayer-toggle ${day.prayers[id] ? 'on' : ''}" data-toggle="${id}" aria-label="Toggle ${PRAYER_LABELS[id]}"></button>
    </div>
  `).join('');
  list.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggle;
      const d = getDay(todayKey());
      d.prayers[id] = !d.prayers[id];
      saveDay(todayKey(), d);
      renderPrayerList(d);
      renderDashboard(d, getHabits(), getProfile());
    });
  });
  document.getElementById('quranRead').checked = day.quran.read;
  document.getElementById('quranSurah').value = day.quran.surah;
  document.getElementById('quranPages').value = day.quran.pages || '';
}
function saveQuran() {
  const d = getDay(todayKey());
  d.quran.read = document.getElementById('quranRead').checked;
  d.quran.surah = document.getElementById('quranSurah').value;
  d.quran.pages = +document.getElementById('quranPages').value || 0;
  saveDay(todayKey(), d);
}

/* ---------------- Habits ---------------- */
function initHabitsTab() {
  document.getElementById('addHabitBtn').addEventListener('click', () => {
    const input = document.getElementById('newHabitName');
    const name = input.value.trim();
    if (!name) return;
    const habits = getHabits();
    habits.push({ id: 'h_' + Date.now(), name, createdAt: todayKey() });
    saveHabits(habits);
    input.value = '';
    renderHabitChecklist(getDay(todayKey()), habits);
    renderCalendar();
    renderDashboard(getDay(todayKey()), habits, getProfile());
  });
  document.getElementById('calPrev').addEventListener('click', () => { calendarViewDate.setMonth(calendarViewDate.getMonth() - 1); renderCalendar(); });
  document.getElementById('calNext').addEventListener('click', () => { calendarViewDate.setMonth(calendarViewDate.getMonth() + 1); renderCalendar(); });
}
function renderHabitChecklist(day, habits) {
  const box = document.getElementById('habitChecklist');
  if (!habits.length) {
    box.innerHTML = `<p class="sub">No habits yet — add your first one above.</p>`;
    return;
  }
  box.innerHTML = habits.map(h => {
    const done = !!day.habits[h.id];
    const streak = habitStreak(h.id);
    return `
      <div class="habit-row">
        <div class="h-left">
          <button class="habit-check ${done ? 'done' : ''}" data-habit="${h.id}">${done ? '✓' : ''}</button>
          <span>${h.name}</span>
        </div>
        <div class="h-actions">
          <span class="h-streak">🔥 ${streak} day streak</span>
          <button class="habit-del" data-del="${h.id}" aria-label="Delete habit">✕</button>
        </div>
      </div>`;
  }).join('');

  box.querySelectorAll('[data-habit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.habit;
      const d = getDay(todayKey());
      d.habits[id] = !d.habits[id];
      saveDay(todayKey(), d);
      renderHabitChecklist(d, getHabits());
      renderCalendar();
      renderDashboard(d, getHabits(), getProfile());
    });
  });
  box.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.del;
      const habits = getHabits().filter(h => h.id !== id);
      saveHabits(habits);
      renderHabitChecklist(getDay(todayKey()), habits);
      renderCalendar();
      renderDashboard(getDay(todayKey()), habits, getProfile());
    });
  });
}
function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const label = document.getElementById('calLabel');
  const habits = getHabits();
  const days = getAllDays();

  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  label.textContent = calendarViewDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = todayKey();

  let html = '';
  for (let i = 0; i < startOffset; i++) html += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month, d);
    const key = formatDateKey(dateObj);
    const rec = days[key];
    let statusClass = '';
    if (rec && habits.length) {
      const pct = habitCompletionPercent(rec, habits);
      if (pct === 100) statusClass = 'full';
      else if (pct > 0) statusClass = 'partial';
    }
    const isToday = key === todayStr ? 'today' : '';
    html += `<div class="cal-cell ${statusClass} ${isToday}"><span class="d">${d}</span><span class="dot"></span></div>`;
  }
  grid.innerHTML = html;
}

/* ---------------- Fitness ---------------- */
function initFitnessTab() {
  document.getElementById('logWeightBtn').addEventListener('click', () => {
    const val = +document.getElementById('weightLogInput').value;
    if (!val) return;
    const profile = getProfile();
    profile.weight = val;
    profile.weightLog = profile.weightLog || [];
    profile.weightLog.push({ date: todayKey(), weight: val });
    saveProfile(profile);
    document.getElementById('weightLogInput').value = '';
    updateBMIDisplay(profile);
    loadProfileForm(profile);
  });

  document.getElementById('addWorkoutBtn').addEventListener('click', () => {
    const name = document.getElementById('wkName').value.trim();
    if (!name) return;
    const sets = +document.getElementById('wkSets').value || 0;
    const reps = +document.getElementById('wkReps').value || 0;
    // Duration is optional. Convert whatever unit the user picked into seconds
    // so it's stored consistently, regardless of whether they typed minutes or seconds.
    const durationRaw = +document.getElementById('wkDuration').value || 0;
    const durationUnit = document.getElementById('wkDurationUnit').value;
    const durationSeconds = durationRaw ? (durationUnit === 'sec' ? durationRaw : durationRaw * 60) : 0;
    let calories = +document.getElementById('wkCalories').value || 0;
    if (!calories) calories = estimateWorkoutCalories(durationSeconds, sets, reps);

    const d = getDay(todayKey());
    d.workouts.push({ name, sets, reps, durationSeconds, calories });
    saveDay(todayKey(), d);

    ['wkName', 'wkSets', 'wkReps', 'wkDuration', 'wkCalories'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('wkDurationUnit').value = 'min';
    renderWorkoutList(d);
    renderDashboard(d, getHabits(), getProfile());
  });

  document.getElementById('saveStepsBtn').addEventListener('click', () => {
    const d = getDay(todayKey());
    d.steps = +document.getElementById('stepsInput').value || 0;
    saveDay(todayKey(), d);
    renderDashboard(d, getHabits(), getProfile());
  });
}
function renderWorkoutList(day) {
  const box = document.getElementById('workoutList');
  document.getElementById('stepsInput').value = day.steps || '';
  const totalDurationLabel = document.getElementById('workoutTotalDuration');
  const totalSeconds = totalWorkoutDurationSeconds(day.workouts);
  totalDurationLabel.textContent = totalSeconds ? `Total duration: ${formatDuration(totalSeconds)}` : '';
  if (!day.workouts.length) { box.innerHTML = `<p class="sub">No workouts logged yet today.</p>`; return; }
  box.innerHTML = day.workouts.map((w, i) => {
    const parts = [`${w.sets || 0} sets × ${w.reps || 0} reps`];
    const durationLabel = formatDuration(w.durationSeconds);
    if (durationLabel) parts.push(durationLabel);
    parts.push(`${w.calories} kcal`);
    return `
    <div class="list-row">
      <div><strong>${w.name}</strong><div class="meta">${parts.join(' · ')}</div></div>
      <button data-wdel="${i}">✕</button>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-wdel]').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = getDay(todayKey());
      d.workouts.splice(+btn.dataset.wdel, 1);
      saveDay(todayKey(), d);
      renderWorkoutList(d);
      renderDashboard(d, getHabits(), getProfile());
    });
  });
}

/* ---------------- Food ---------------- */
function initFoodTab() {
  document.getElementById('addMealBtn').addEventListener('click', () => {
    const meal = document.getElementById('mealType').value;
    const name = document.getElementById('mealName').value.trim();
    if (!name) return;
    let calories = +document.getElementById('mealCalories').value || 0;
    if (!calories) calories = estimateFoodCalories(name);

    const d = getDay(todayKey());
    d.food[meal].push({ name, calories });
    saveDay(todayKey(), d);

    document.getElementById('mealName').value = '';
    document.getElementById('mealCalories').value = '';
    renderMealBreakdown(d);
    renderDashboard(d, getHabits(), getProfile());
  });
}
function renderMealBreakdown(day) {
  const box = document.getElementById('mealBreakdown');
  const mealNames = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };
  let html = '';
  Object.keys(mealNames).forEach(m => {
    const items = day.food[m];
    html += `<div class="meal-group"><h4>${mealNames[m]}</h4>`;
    if (!items.length) html += `<p class="sub">Nothing logged.</p>`;
    else items.forEach((item, i) => {
      html += `<div class="list-row"><span>${item.name} <span class="meta">${item.calories} kcal</span></span><button data-fdel="${m}:${i}">✕</button></div>`;
    });
    html += `</div>`;
  });
  box.innerHTML = html;
  box.querySelectorAll('[data-fdel]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [meal, idx] = btn.dataset.fdel.split(':');
      const d = getDay(todayKey());
      d.food[meal].splice(+idx, 1);
      saveDay(todayKey(), d);
      renderMealBreakdown(d);
      renderDashboard(d, getHabits(), getProfile());
    });
  });
  document.getElementById('foodTotalCal').textContent = totalFoodCalories(day.food) + ' kcal';
}

/* ---------------- Water ---------------- */
function initWaterTab() {
  document.getElementById('waterPlus').addEventListener('click', () => changeWater(1));
  document.getElementById('waterMinus').addEventListener('click', () => changeWater(-1));
  document.getElementById('waterGoalInput').addEventListener('change', () => {
    const d = getDay(todayKey());
    d.water.goal = +document.getElementById('waterGoalInput').value || 8;
    saveDay(todayKey(), d);
    renderWaterVisual(d);
    renderDashboard(d, getHabits(), getProfile());
  });
}
function changeWater(delta) {
  const d = getDay(todayKey());
  d.water.glasses = Math.max(0, d.water.glasses + delta);
  saveDay(todayKey(), d);
  renderWaterVisual(d);
  renderDashboard(d, getHabits(), getProfile());
}
function renderWaterVisual(day) {
  document.getElementById('waterCount').textContent = day.water.glasses;
  document.getElementById('waterGoalLabel').textContent = day.water.goal;
  document.getElementById('waterGoalInput').value = day.water.goal;
  const pct = Math.min(1, day.water.glasses / (day.water.goal || 1));
  const glassHeight = 140;
  const fillHeight = glassHeight * pct;
  const rect = document.getElementById('waterFillRect');
  rect.setAttribute('height', fillHeight);
  rect.setAttribute('y', 10 + (glassHeight - fillHeight));
}

/* ---------------- Sleep ---------------- */
function initSleepTab() {
  document.getElementById('saveSleepBtn').addEventListener('click', () => {
    const sleepTime = document.getElementById('sleepTime').value;
    const wakeTime = document.getElementById('wakeTime').value;
    const hours = sleepHours(sleepTime, wakeTime);
    const d = getDay(todayKey());
    d.sleep = { sleepTime, wakeTime, hours };
    saveDay(todayKey(), d);
    renderSleepInfo(d);
    renderDashboard(d, getHabits(), getProfile());
  });
}
function renderSleepInfo(day) {
  document.getElementById('sleepTime').value = day.sleep.sleepTime || '';
  document.getElementById('wakeTime').value = day.sleep.wakeTime || '';
  document.getElementById('sleepTotal').textContent = formatHoursMinutes(day.sleep.hours || 0);
  const analysis = document.getElementById('sleepAnalysis');
  if (!day.sleep.hours) analysis.textContent = 'Log your sleep and wake times to see an analysis.';
  else if (day.sleep.hours < 6) analysis.textContent = 'That\'s on the low side — most adults benefit from 7–9 hours.';
  else if (day.sleep.hours <= 9) analysis.textContent = 'Right in the healthy range. Nicely rested.';
  else analysis.textContent = 'That\'s quite a lot of sleep — fine occasionally, but worth noticing if it\'s frequent.';
}

/* ---------------- AI ---------------- */
function initAiTab() {
  document.getElementById('generateAiBtn').addEventListener('click', generateAiInsights);
  document.getElementById('saveAiKeyBtn').addEventListener('click', () => {
    const settings = getSettings();
    settings.aiProvider = document.getElementById('aiProvider').value;
    settings.aiApiKey = document.getElementById('aiApiKey').value.trim();
    saveSettings(settings);
    alert('AI settings saved.');
  });
}

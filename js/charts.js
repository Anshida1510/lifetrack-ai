/* =========================================================
   charts.js
   - renderDayArc(): draws the signature "Day Arc" SVG on the
     dashboard, tracing the five prayers across a day/night sky.
   - Chart.js setups for the Prayer tab and Analytics tab.
   ========================================================= */

const PRAYER_ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYER_LABELS = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
// Position of each prayer along the arc, 0 = dawn edge, 1 = night edge.
const PRAYER_T = { fajr: 0.06, dhuhr: 0.42, asr: 0.58, maghrib: 0.80, isha: 0.95 };

function arcXY(t) {
  const x = 40 + t * 720;
  const y = 208 - 158 * Math.sin(t * Math.PI);
  return { x, y };
}

function currentDayFraction() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  // Map 4:00 -> 0.0 and 23:00 -> 1.0 (roughly dawn to late night)
  return Math.max(0, Math.min(1, (hour - 4) / 19));
}

function renderDayArc(dayRecord) {
  const svg = document.getElementById('dayArc');
  if (!svg) return;

  let path = `M 40 208`;
  for (let t = 0; t <= 1.001; t += 0.02) {
    const { x, y } = arcXY(t);
    path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }

  const markers = PRAYER_ORDER.map(id => {
    const { x, y } = arcXY(PRAYER_T[id]);
    const done = dayRecord.prayers[id];
    return `
      <g class="arc-marker">
        <circle cx="${x}" cy="${y}" r="10" fill="${done ? 'var(--growth-green)' : 'var(--card-bg)'}"
                stroke="${done ? 'var(--growth-green)' : 'var(--ink-soft)'}" stroke-width="2"/>
        ${done ? `<text x="${x}" y="${y + 4}" font-size="11" text-anchor="middle" fill="#fff">✓</text>` : ''}
        <text x="${x}" y="${y + 26}" font-size="13" text-anchor="middle" fill="var(--ink)" font-family="Inter, sans-serif">${PRAYER_LABELS[id]}</text>
      </g>`;
  }).join('');

  const now = arcXY(currentDayFraction());

  svg.innerHTML = `
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#E8A54B" stop-opacity="0.25"/>
        <stop offset="35%" stop-color="#6FA8C7" stop-opacity="0.20"/>
        <stop offset="65%" stop-color="#6FA8C7" stop-opacity="0.20"/>
        <stop offset="85%" stop-color="#C2678F" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#1B2A4A" stop-opacity="0.30"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="800" height="230" fill="url(#skyGrad)" rx="16"/>
    <path d="${path}" fill="none" stroke="var(--border)" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${now.x}" cy="${now.y}" r="6" fill="var(--dawn-amber)"/>
    ${markers}
  `;
}

// ---- Chart.js instances kept here so we can destroy + redraw on update ----
const chartInstances = {};

function upsertChart(canvasId, config) {
  const el = document.getElementById(canvasId);
  if (!el) return;
  if (chartInstances[canvasId]) chartInstances[canvasId].destroy();
  chartInstances[canvasId] = new Chart(el, config);
}

function chartTextColor() {
  return getComputedStyle(document.body).getPropertyValue('--ink').trim() || '#23262B';
}
function chartGridColor() {
  return getComputedStyle(document.body).getPropertyValue('--border').trim() || '#E2DED2';
}

function baseChartOptions(extra = {}) {
  return Object.assign({
    responsive: true,
    plugins: { legend: { labels: { color: chartTextColor() } } },
    scales: {
      x: { ticks: { color: chartTextColor() }, grid: { color: chartGridColor() } },
      y: { ticks: { color: chartTextColor() }, grid: { color: chartGridColor() }, beginAtZero: true }
    }
  }, extra);
}

function renderPrayerWeekChart() {
  const week = getLastNDays(7);
  const labels = week.map(d => new Date(d.date).toLocaleDateString(undefined, { weekday: 'short' }));
  const data = week.map(d => prayerCompletionCount(d));
  upsertChart('prayerWeekChart', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Prayers completed', data, backgroundColor: '#6FA8C7', borderRadius: 6 }] },
    options: baseChartOptions({ scales: { y: { beginAtZero: true, max: 5, ticks: { color: chartTextColor(), stepSize: 1 }, grid: { color: chartGridColor() } }, x: { ticks: { color: chartTextColor() }, grid: { display: false } } } })
  });
}

function renderAnalyticsCharts() {
  const days = getLastNDays(14);
  const habits = getHabits();
  const labels = days.map(d => new Date(d.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));

  // Weight progress from profile weightLog
  const profile = getProfile();
  const weightLog = [...(profile.weightLog || [])].sort((a, b) => a.date.localeCompare(b.date));
  upsertChart('chartWeight', {
    type: 'line',
    data: {
      labels: weightLog.map(w => w.date),
      datasets: [{ label: 'Weight (kg)', data: weightLog.map(w => w.weight), borderColor: '#4E8368', backgroundColor: '#4E836833', fill: true, tension: 0.3 }]
    },
    options: baseChartOptions()
  });

  upsertChart('chartHabits', {
    type: 'line',
    data: { labels, datasets: [{ label: 'Habit completion %', data: days.map(d => habitCompletionPercent(d, habits)), borderColor: '#4E8368', backgroundColor: '#4E836833', fill: true, tension: 0.3 }] },
    options: baseChartOptions({ scales: { y: { max: 100, ticks: { color: chartTextColor() }, grid: { color: chartGridColor() } }, x: { ticks: { color: chartTextColor() }, grid: { display: false } } } })
  });

  upsertChart('chartPrayer', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Prayers completed', data: days.map(d => prayerCompletionCount(d)), backgroundColor: '#6FA8C7', borderRadius: 5 }] },
    options: baseChartOptions({ scales: { y: { max: 5, ticks: { color: chartTextColor(), stepSize: 1 }, grid: { color: chartGridColor() } }, x: { ticks: { color: chartTextColor() }, grid: { display: false } } } })
  });

  upsertChart('chartWorkout', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Calories burned', data: days.map(d => totalWorkoutCalories(d.workouts)), backgroundColor: '#C2678F', borderRadius: 5 }] },
    options: baseChartOptions()
  });

  upsertChart('chartWaterHistory', {
    type: 'bar',
    data: { labels, datasets: [
      { label: 'Glasses', data: days.map(d => d.water.glasses), backgroundColor: '#6FA8C7', borderRadius: 5 },
      { label: 'Goal', data: days.map(d => d.water.goal), backgroundColor: '#E2DED2', borderRadius: 5 }
    ] },
    options: baseChartOptions()
  });
}

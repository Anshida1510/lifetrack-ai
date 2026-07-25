/* =========================================================
   ai.js
   The "AI Assistant" tab. By default this works completely
   offline using a rule-based analysis of the day's data (no
   API key, no internet, no cost). If the user pastes a Gemini
   or OpenAI key in Settings, we instead send a short summary
   of their data to that API and show the model's reply.
   ========================================================= */

// Builds a set of short feedback lines from today's data — no network needed.
function buildRuleBasedInsights(dayRecord, habits, profile) {
  const lines = [];
  const prayerCount = prayerCompletionCount(dayRecord);
  const habitPct = habitCompletionPercent(dayRecord, habits);
  const score = dailyProgressScore(dayRecord, habits);

  // Prayer feedback
  if (prayerCount === 5) {
    lines.push({ type: 'good', text: 'All five prayers completed today — that consistency is the foundation everything else builds on.' });
  } else if (prayerCount === 0) {
    lines.push({ type: 'warn', text: 'No prayers logged yet today. Even marking one now keeps the habit alive — start with the nearest one.' });
  } else {
    const missing = PRAYER_ORDER.filter(p => !dayRecord.prayers[p]);
    lines.push({ type: 'info', text: `${prayerCount}/5 prayers done. Remaining: ${missing.map(m => PRAYER_LABELS[m]).join(', ')}.` });
  }

  // Habit feedback
  if (habits.length === 0) {
    lines.push({ type: 'info', text: 'You haven\'t added any habits yet. Try starting with 2–3 small ones, like "Drink water" or "Sleep on time".' });
  } else if (habitPct === 100) {
    lines.push({ type: 'good', text: `Every habit checked off today (${habits.length}/${habits.length}). That's a clean sweep.` });
  } else if (habitPct < 40) {
    lines.push({ type: 'warn', text: `Only ${habitPct}% of habits done so far. Pick just one to finish next — momentum matters more than perfection.` });
  } else {
    lines.push({ type: 'info', text: `${habitPct}% of habits completed today. Keep going.` });
  }

  // Water
  const waterPct = dayRecord.water.goal ? Math.round((dayRecord.water.glasses / dayRecord.water.goal) * 100) : 0;
  if (waterPct < 50) lines.push({ type: 'warn', text: `Water intake is at ${dayRecord.water.glasses}/${dayRecord.water.goal} glasses. Try to catch up over the next few hours.` });
  else if (waterPct >= 100) lines.push({ type: 'good', text: 'Water goal reached — nicely hydrated today.' });

  // Sleep
  if (dayRecord.sleep.hours) {
    if (dayRecord.sleep.hours < 6) lines.push({ type: 'warn', text: `Only ${formatHoursMinutes(dayRecord.sleep.hours)} of sleep logged. Aim to wind down earlier tonight.` });
    else if (dayRecord.sleep.hours >= 7 && dayRecord.sleep.hours <= 9) lines.push({ type: 'good', text: `${formatHoursMinutes(dayRecord.sleep.hours)} of sleep is right in a healthy range.` });
  }

  // Workout suggestion
  if (dayRecord.workouts.length === 0) {
    lines.push({ type: 'info', text: 'No workout logged yet. Even a 15-minute walk or a short bodyweight circuit (squats, push-ups, plank) counts.' });
  } else {
    const cals = totalWorkoutCalories(dayRecord.workouts);
    lines.push({ type: 'good', text: `${dayRecord.workouts.length} workout(s) logged, about ${cals} kcal burned. Good work.` });
  }

  // Nutrition suggestion
  const calIn = totalFoodCalories(dayRecord.food);
  if (calIn === 0) {
    lines.push({ type: 'info', text: 'No meals logged yet — tracking even roughly helps you notice patterns over time.' });
  } else {
    lines.push({ type: 'info', text: `About ${calIn} kcal logged from meals today. Balance the rest of the day around protein and vegetables if you're short on either.` });
  }

  // Weight vs target motivation
  if (profile.weight && profile.targetWeight) {
    const diff = +(profile.weight - profile.targetWeight).toFixed(1);
    if (Math.abs(diff) < 0.3) {
      lines.push({ type: 'good', text: 'You are essentially at your target weight — focus now on maintaining these habits.' });
    } else {
      const direction = diff > 0 ? 'lose' : 'gain';
      lines.push({ type: 'info', text: `About ${Math.abs(diff)} kg left to ${direction} to reach your target of ${profile.targetWeight} kg. Small daily consistency gets you there.` });
    }
  }

  // Overall motivation line based on score
  if (score >= 80) lines.push({ type: 'good', text: `Daily score: ${score}/100 — an excellent, well-rounded day.` });
  else if (score >= 50) lines.push({ type: 'info', text: `Daily score: ${score}/100 — solid progress, a couple of areas still open.` });
  else lines.push({ type: 'warn', text: `Daily score: ${score}/100 — a slower day. Tomorrow is a fresh start; pick one habit to anchor it.` });

  return lines;
}

function renderAiLines(container, lines) {
  container.innerHTML = lines.map(l => `<div class="ai-line ${l.type}">${l.text}</div>`).join('');
}

// Builds a compact plain-text summary of today's data to send to a real LLM.
function buildDataSummaryForLLM(dayRecord, habits, profile) {
  return `User profile: name=${profile.name || 'unknown'}, age=${profile.age || '?'}, height=${profile.height || '?'}cm, weight=${profile.weight || '?'}kg, target weight=${profile.targetWeight || '?'}kg, goal duration=${profile.goalDuration || '?'} months.
Today's data:
- Prayers completed: ${prayerCompletionCount(dayRecord)}/5 (${PRAYER_ORDER.filter(p => dayRecord.prayers[p]).map(p => PRAYER_LABELS[p]).join(', ') || 'none'})
- Quran read today: ${dayRecord.quran.read ? 'yes' : 'no'}
- Habits: ${habits.map(h => `${h.name}=${dayRecord.habits[h.id] ? 'done' : 'not done'}`).join('; ') || 'none set up'}
- Water: ${dayRecord.water.glasses}/${dayRecord.water.goal} glasses
- Sleep: ${dayRecord.sleep.hours || 0} hours
- Workouts: ${dayRecord.workouts.map(w => w.name).join(', ') || 'none'}
- Steps: ${dayRecord.steps || 0}
- Calories consumed: ${totalFoodCalories(dayRecord.food)}
- Calories burned: ${totalWorkoutCalories(dayRecord.workouts)}

Please give short, warm, practical feedback (4-6 bullet points) covering: overall assessment, one habit improvement suggestion, one workout suggestion, one nutrition suggestion, and a short motivational closing line.`;
}

async function callGemini(apiKey, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || 'Gemini API error');
  return data.candidates?.[0]?.content?.parts?.map(p => p.text).join('\n') || 'No response text returned.';
}

async function callOpenAI(apiKey, prompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a supportive personal habit, health, and spiritual growth coach.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || 'OpenAI API error');
  return data.choices?.[0]?.message?.content || 'No response text returned.';
}

async function generateAiInsights() {
  const container = document.getElementById('aiOutput');
  const dayRecord = getDay(todayKey());
  const habits = getHabits();
  const profile = getProfile();
  const settings = getSettings();

  if (settings.aiProvider === 'none' || !settings.aiApiKey) {
    renderAiLines(container, buildRuleBasedInsights(dayRecord, habits, profile));
    return;
  }

  container.innerHTML = `<div class="ai-line">Thinking...</div>`;
  const prompt = buildDataSummaryForLLM(dayRecord, habits, profile);
  try {
    const text = settings.aiProvider === 'gemini'
      ? await callGemini(settings.aiApiKey, prompt)
      : await callOpenAI(settings.aiApiKey, prompt);
    container.innerHTML = `<div class="ai-line good" style="white-space:pre-wrap;">${text}</div>`;
  } catch (err) {
    console.error(err);
    renderAiLines(container, [
      { type: 'warn', text: `Couldn't reach the ${settings.aiProvider} API (${err.message}). Showing the built-in assistant instead.` },
      ...buildRuleBasedInsights(dayRecord, habits, profile)
    ]);
  }
}

// A short one-line note shown on the dashboard card, always rule-based (fast, no network).
function dashboardAiNote(dayRecord, habits, profile) {
  const lines = buildRuleBasedInsights(dayRecord, habits, profile);
  const priority = lines.find(l => l.type === 'warn') || lines.find(l => l.type === 'good') || lines[0];
  return priority ? priority.text : 'Log today\'s activity to get personalized feedback.';
}

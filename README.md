# LifeTrack AI

A personal habit, health, and spiritual growth tracker — built with plain HTML, CSS, and JavaScript, so it's easy to read, extend, and put in a portfolio.

## 1. Folder structure

```
LifeTrack-AI/
├── index.html          One page containing every tab/section (Dashboard, Profile, Prayer, Habits, Fitness, Food, Water, Sleep, AI, Analytics)
├── css/
│   └── style.css       All styling, design tokens (colors/fonts), dark mode, responsive layout
├── js/
│   ├── storage.js       Reads/writes data to the browser's localStorage
│   ├── utils.js         BMI, calorie estimates, streaks, sleep math, scoring
│   ├── charts.js         Chart.js graphs + the "Day Arc" signature visual
│   ├── ai.js            The AI Assistant (offline rule-based, or optional Gemini/OpenAI call)
│   └── app.js            Wires everything together: navigation + all event listeners
└── README.md
```

Files load in this order in `index.html`: `storage.js` → `utils.js` → `charts.js` → `ai.js` → `app.js`. Each later file uses functions defined in the ones before it, so keep that order if you add new `<script>` tags.

## 2. How to run it locally

You don't need Node.js, npm, or a build step — it's plain static files.

**Easiest way:**
1. Download/copy the `LifeTrack-AI` folder to your computer.
2. Double-click `index.html` — it opens in your browser and works immediately.

**Recommended way (avoids some browser quirks with local files):**
1. Install the free "Live Server" extension in VS Code.
2. Open the `LifeTrack-AI` folder in VS Code.
3. Right-click `index.html` → "Open with Live Server".

**Or with Python** (already installed on most systems):
```bash
cd LifeTrack-AI
python3 -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

## 3. How data is stored

Right now, all data (profile, habits, daily logs) is saved in your browser's `localStorage` — nothing leaves your device, and no account or internet connection is required. This is intentional so you can build and test the whole app for free before adding a backend.

**Trade-off to know:** localStorage is per-browser, per-device. Clearing your browser data will erase it, and it won't sync between your phone and laptop. That's exactly what Firebase solves — see below.

## 4. Connecting Firebase (optional next step)

To make data sync across devices and support real user accounts:

1. Create a project at [firebase.google.com](https://firebase.google.com) → add a **Web App** → copy the config snippet it gives you.
2. Add the Firebase SDK to `index.html`, just above `js/storage.js`:
   ```html
   <script type="module" src="js/firebase-init.js"></script>
   ```
3. Create `js/firebase-init.js` with your config and initialize **Firebase Authentication** (for login) and **Cloud Firestore** (for the database).
4. In `storage.js`, replace the bodies of `getProfile`, `saveProfile`, `getDay`, `saveDay`, `getAllDays`, `getHabits`, and `saveHabits` with Firestore reads/writes (e.g. `getDoc`/`setDoc` on a document per user). Every other file (`utils.js`, `charts.js`, `ai.js`, `app.js`) calls these same function names, so nothing else needs to change.

## 5. Connecting a real AI model (optional)

By default, the **AI Assistant** tab uses a built-in, offline, rule-based engine (see `buildRuleBasedInsights` in `js/ai.js`) — it looks at your prayers, habits, water, sleep, workouts, and meals for the day and writes short feedback. No API key needed.

If you want richer, natural-language responses:
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/) (Gemini) or [platform.openai.com](https://platform.openai.com/) (OpenAI).
2. Open the **AI Assistant** tab in the app → choose a provider → paste your key → **Save Settings**.
3. The key is stored only in your browser's localStorage and sent directly from your browser to that provider's API — it never touches a third-party server.

**Important:** Never commit an API key to a public GitHub repo. If you deploy this as a portfolio piece, leave the provider as "Built-in (offline)" by default so visitors don't need a key to see it work.

## 6. Notes on the calorie/BMI numbers

The BMI formula is the standard one (`weight(kg) / height(m)²`), which is accurate. The workout- and food-calorie *estimates*, however, are simplified approximations meant for a habit-tracking app, not medical or clinical nutrition advice — they're clearly editable so users can type in their own numbers instead.

## 7. Ideas for extending this project

- Add authentication (Firebase Auth) so multiple people can use it with their own data.
- Add push notifications/reminders for prayer times and water goals.
- Add a PWA manifest + service worker so it can be "installed" on a phone home screen.
- Replace the calorie-estimate lookup table with a real nutrition API.

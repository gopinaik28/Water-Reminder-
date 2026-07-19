const { app, BrowserWindow, ipcMain, screen, Tray, Menu, powerMonitor, nativeImage } = require('electron');
const path = require('path');
const store = require('./store');

let mainWindow;
let rainWindow;
let rainHideTimer;
let tray;
let timerId;
let data; // persisted stats/settings, loaded once app is ready
let isQuitting = false; // only true when "Quit" is picked from the tray menu

// Test timers (only if run with --test flag explicitly)
const isTestMode = process.argv.includes('--test');
const SNOOZE_INTERVAL = isTestMode ? 5 * 1000 : 5 * 60 * 1000;
const IDLE_THRESHOLD_SECONDS = 120; // treat >2 min idle as "away from desk"
const IDLE_RECHECK_MS = 30 * 1000;

let currentIntervalMs;

const WAITER_LINES = [
  'Splash! Water time! 🐘💦',
  'Ahem... thirsty? 💧',
  'Yo bro, water time! 🐘',
  'Hydration check! 🚰',
  'Water o\'clock! ⏰',
  'The elephant remembers! 🐘',
  'Knock knock, it\'s water time 🚪💧'
];

const COMPLETION_MESSAGES = [
  'Nice sip! 👏',
  'Hydration +1 💧',
  'Your cells thank you 🙌',
  'Splash! Well done 🚰',
  'Keep it flowing 🌊'
];

const GOAL_MESSAGES = [
  "🎉 Daily goal crushed! You're a hydration legend!",
  '🏆 Goal reached! Your future self says thanks.',
  '💧🔥 Fully hydrated hero status: unlocked!'
];

const STREAK_MILESTONES = {
  3: '🔥 3-day streak! A habit is forming!',
  7: '🏅 7-day streak! One full week strong!',
  14: '💎 14-day streak! Two weeks of dedication!',
  30: '👑 30-day streak! Hydration royalty!',
  60: '🚀 60-day streak! Unstoppable!',
  100: '🌟 100-day streak! Legendary status!'
};

const STREAK_BROKEN_MESSAGE = "🌱 Streak reset — let's build a new one!";

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function todayStr() {
  return new Date().toLocaleDateString('en-CA');
}

function yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString('en-CA');
}

function ensureFreshDay() {
  const today = todayStr();
  if (data.todayDate !== today) {
    data.todayDate = today;
    data.todayCount = 0;
  }
}

function createWindow() {
  const { x: workX, y: workY, width } = screen.getPrimaryDisplay().workArea;

  const winWidth = 200;
  const winHeight = 260;

  mainWindow = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    x: workX + width - winWidth - 20,
    y: workY + 20,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  mainWindow.loadFile('index.html');

  mainWindow.on('show', () => {
    mainWindow.focus();
  });
}

function createRainOverlay() {
  const { bounds } = screen.getPrimaryDisplay();

  if (rainHideTimer) clearTimeout(rainHideTimer);
  if (rainWindow) {
    rainWindow.destroy();
    rainWindow = null;
  }

  rainWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Highest z-order so it shows above full-screen apps too, and never
  // steals focus or intercepts clicks from whatever is underneath it.
  rainWindow.setAlwaysOnTop(true, 'screen-saver');
  rainWindow.setIgnoreMouseEvents(true, { forward: true });
  rainWindow.loadFile('rain-overlay.html');

  rainWindow.once('ready-to-show', () => {
    if (rainWindow) rainWindow.showInactive();
  });

  rainHideTimer = setTimeout(() => {
    if (rainWindow) {
      rainWindow.destroy();
      rainWindow = null;
    }
  }, 5800);
}

function showReminder() {
  if (!mainWindow) {
    createWindow();
  }
  ensureFreshDay();
  createRainOverlay();
  mainWindow.show();
  mainWindow.webContents.send('reminder-shown', {
    quote: pick(WAITER_LINES),
    todayCount: data.todayCount,
    dailyGoal: data.dailyGoal,
    streak: data.streak
  });
}

function hideReminder() {
  if (mainWindow) {
    mainWindow.hide();
  }
}

function scheduleReminder(duration) {
  if (timerId) clearTimeout(timerId);
  timerId = setTimeout(attemptShowReminder, duration);
}

function attemptShowReminder() {
  const idleSeconds = powerMonitor.getSystemIdleTime();
  if (idleSeconds > IDLE_THRESHOLD_SECONDS) {
    // Away from desk - don't nag an empty room, just check back soon.
    timerId = setTimeout(attemptShowReminder, IDLE_RECHECK_MS);
    return;
  }
  showReminder();
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: `💧 Today: ${data.todayCount}/${data.dailyGoal}   🔥 Streak: ${data.streak}`, enabled: false },
    { type: 'separator' },
    { label: 'Trigger Reminder Now', click: () => showReminder() },
    { label: 'Reset Timer', click: () => scheduleReminder(currentIntervalMs) },
    { type: 'separator' },
    {
      label: 'Reminder Interval',
      submenu: [30, 40, 60, 90].map((min) => ({
        label: `${min} minutes`,
        type: 'radio',
        checked: data.intervalMinutes === min,
        click: () => setIntervalMinutes(min)
      }))
    },
    {
      label: 'Daily Goal',
      submenu: [6, 8, 10, 12].map((g) => ({
        label: `${g} glasses`,
        type: 'radio',
        checked: data.dailyGoal === g,
        click: () => setDailyGoal(g)
      }))
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
}

function updateTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(buildTrayMenu());
  tray.setToolTip(`Water Reminder — ${data.todayCount}/${data.dailyGoal} today, ${data.streak} day streak`);
}

function setIntervalMinutes(min) {
  data.intervalMinutes = min;
  store.save(data);
  if (!isTestMode) {
    currentIntervalMs = min * 60 * 1000;
    scheduleReminder(currentIntervalMs);
  }
  updateTrayMenu();
}

function setDailyGoal(g) {
  data.dailyGoal = g;
  store.save(data);
  updateTrayMenu();
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayIconTemplate.png'));
  icon.setTemplateImage(true);
  tray = new Tray(icon);
  updateTrayMenu();
}

app.whenReady().then(() => {
  const fs = require('fs');
  const trayIconPath = path.join(__dirname, 'assets', 'trayIconTemplate.png');
  if (!fs.existsSync(trayIconPath)) {
    const placeholderPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );
    fs.writeFileSync(trayIconPath, placeholderPng);
  }

  data = store.load();
  ensureFreshDay();
  currentIntervalMs = isTestMode ? 15 * 1000 : data.intervalMinutes * 60 * 1000;

  createWindow();
  createTray();
  scheduleReminder(currentIntervalMs);

  // Auto-start on login for production builds
  if (app.isPackaged) {
    app.setLoginItemSettings({
      openAtLogin: true,
      path: process.execPath
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

ipcMain.on('completed', () => {
  ensureFreshDay();
  const today = todayStr();
  const isFirstToday = data.todayCount === 0;
  const previousStreak = data.streak;

  data.todayCount += 1;
  data.totalCompleted += 1;

  let streakBroken = false;
  let streakMilestone = null;

  if (isFirstToday) {
    if (data.lastCompletedDate === yesterdayStr()) {
      data.streak += 1;
    } else if (data.lastCompletedDate !== today) {
      if (previousStreak > 1) streakBroken = true;
      data.streak = 1;
    }
    streakMilestone = STREAK_MILESTONES[data.streak] || null;
  }
  data.lastCompletedDate = today;
  store.save(data);
  updateTrayMenu();

  const goalReached = data.todayCount === data.dailyGoal;
  const celebrate = goalReached || Boolean(streakMilestone);

  let message;
  if (streakMilestone) {
    message = streakMilestone;
  } else if (goalReached) {
    message = pick(GOAL_MESSAGES);
  } else if (streakBroken) {
    message = STREAK_BROKEN_MESSAGE;
  } else {
    message = pick(COMPLETION_MESSAGES);
  }

  if (mainWindow) {
    mainWindow.webContents.send('completion-result', {
      todayCount: data.todayCount,
      dailyGoal: data.dailyGoal,
      streak: data.streak,
      goalReached,
      celebrate,
      message
    });
  }

  if (timerId) clearTimeout(timerId);
  setTimeout(() => {
    hideReminder();
    scheduleReminder(currentIntervalMs);
  }, celebrate ? 2200 : 1400);
});

ipcMain.on('snooze', () => {
  hideReminder();
  scheduleReminder(SNOOZE_INTERVAL);
});

app.on('window-all-closed', () => {
  // App stays alive in tray
});

// Only the tray's explicit "Quit" should ever actually terminate the app.
// Cmd+Q, Dock right-click "Quit", etc. would otherwise kill it outright
// (Electron's default), which is exactly the "runs only while I have it
// open" behavior we don't want for a background reminder utility.
app.on('before-quit', (event) => {
  if (!isQuitting) {
    event.preventDefault();
    hideReminder();
  }
});

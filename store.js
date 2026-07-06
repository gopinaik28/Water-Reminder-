const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  totalCompleted: 0,
  todayCount: 0,
  todayDate: null,
  streak: 0,
  lastCompletedDate: null,
  dailyGoal: 8,
  intervalMinutes: 40
};

function storePath() {
  return path.join(app.getPath('userData'), 'water-reminder-store.json');
}

function load() {
  try {
    const raw = fs.readFileSync(storePath(), 'utf-8');
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(data) {
  fs.writeFileSync(storePath(), JSON.stringify(data, null, 2));
}

module.exports = { load, save };

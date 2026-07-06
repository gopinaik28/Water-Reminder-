const { ipcRenderer } = require('electron');

const headerText = document.getElementById('header-text');
const statsLine = document.getElementById('stats-line');
const progressFill = document.getElementById('progress-fill');
const messageBanner = document.getElementById('message-banner');
const buttonGroup = document.getElementById('button-group');
const card = document.getElementById('reminder-card');
const confetti = document.getElementById('confetti');

document.getElementById('btn-completed').addEventListener('click', () => {
  ipcRenderer.send('completed');
});

document.getElementById('btn-snooze').addEventListener('click', () => {
  ipcRenderer.send('snooze');
});

function updateStatsLine(todayCount, dailyGoal, streak) {
  statsLine.textContent = `💧 ${todayCount}/${dailyGoal} today   🔥 ${streak} day streak`;
  const pct = Math.min(100, Math.round((todayCount / dailyGoal) * 100));
  progressFill.style.width = `${pct}%`;
  progressFill.classList.toggle('full', pct >= 100);
}

function fireConfetti() {
  confetti.classList.remove('burst');
  void confetti.offsetWidth;
  confetti.classList.add('burst');
}

ipcRenderer.on('reminder-shown', (event, payload) => {
  headerText.textContent = payload.quote;
  updateStatsLine(payload.todayCount, payload.dailyGoal, payload.streak);
  messageBanner.classList.remove('visible');
  buttonGroup.style.display = 'flex';
  card.classList.remove('celebrate');

  // Restart the walk-in animation every time the reminder appears (a
  // forwards-filling CSS animation only plays once per page load otherwise,
  // since the window is hidden/shown rather than reloaded).
  card.classList.remove('enter');
  void card.offsetWidth;
  card.classList.add('enter');

  playNotificationChime();
  setTimeout(playWaterDropSound, 300);
});

ipcRenderer.on('completion-result', (event, payload) => {
  updateStatsLine(payload.todayCount, payload.dailyGoal, payload.streak);
  messageBanner.textContent = payload.message;
  messageBanner.classList.add('visible');
  buttonGroup.style.display = 'none';
  if (payload.celebrate) {
    card.classList.add('celebrate');
    fireConfetti();
  }
});

// Synthesize a soft "double knock" chime (Slack-notification-style) that
// plays right as the reminder pops into view.
function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();

    function knock(time, freq, gainPeak) {
      const duration = 0.06;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = freq;
      bandpass.Q.value = 1.1;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

      noise.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(ctx.destination);

      noise.start(time);
      noise.stop(time + duration);
    }

    const now = ctx.currentTime;
    knock(now, 900, 0.35);
    knock(now + 0.12, 650, 0.28);
  } catch (e) {
    console.error('Failed to play notification chime:', e);
  }
}

// Synthesize a gentle water drop sound when the reminder appears
function playWaterDropSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();

    // First bubble / drop
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(200, ctx.currentTime);
    osc1.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.12);

    gain1.gain.setValueAtTime(0.2, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start();
    osc1.stop(ctx.currentTime + 0.15);

    // Second bubble / drop slightly delayed for a richer sound
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(250, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(1000, ctx.currentTime + 0.1);

      gain2.gain.setValueAtTime(0.15, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);

      osc2.start();
      osc2.stop(ctx.currentTime + 0.12);
    }, 80);
  } catch (e) {
    console.error('Failed to play notification sound:', e);
  }
}

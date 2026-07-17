/* ============================================================
   To-Do Life Dashboard — app.js
   Single-file ES6+ application, no dependencies, no build step.
   ============================================================ */

/* ============================================================
   Constants
   ============================================================ */
const KEYS = {
  userName:      'dashboard_userName',
  pomoDuration:  'dashboard_pomoDuration',
  sortOrder:     'dashboard_sortOrder',
  theme:         'dashboard_theme',
  tasks:         'dashboard_tasks',
  links:         'dashboard_links',
};

const DEFAULT_POMO  = 25;
const DEFAULT_SORT  = 'date';
const DEFAULT_THEME = 'light';

/* ============================================================
   Storage Module
   ============================================================ */
const storage = (() => {
  /**
   * Read a JSON-serialised value from localStorage.
   * Returns null on any error (missing key, parse failure, quota issue).
   */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /**
   * Write a JSON-serialised value to localStorage.
   * Throws a typed DOMException on quota / security errors so callers can
   * catch and handle gracefully.
   */
  function set(key, value) {
    // May throw DOMException — callers are responsible for catching.
    localStorage.setItem(key, JSON.stringify(value));
  }

  /**
   * Remove a key from localStorage silently.
   */
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing to do — key is absent from the user's perspective.
    }
  }

  /**
   * Test whether localStorage is available and writeable.
   * Returns false in private-browsing modes where storage is disabled,
   * or when the quota is already full.
   */
  function available() {
    const testKey = '__dashboard_storage_test__';
    try {
      localStorage.setItem(testKey, '1');
      localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  return { get, set, remove, available };
})();

/* ============================================================
   Greeting Component
   ============================================================ */
const greeting = (() => {
  /** Interval handle — stored so the interval can be cleared if needed. */
  let intervalId = null;

  /** Map an hour (0–23) to the appropriate salutation string. */
  function getSalutation(hour) {
    if (hour >= 5  && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 17) return 'Good Afternoon';
    if (hour >= 18 && hour <= 20) return 'Good Evening';
    return 'Good Night'; // [0,4] and [21,23]
  }

  /** Write the greeting HTML to #greeting. */
  function render() {
    const now        = new Date();
    const hour       = now.getHours();
    const timeStr    = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const dateStr    = now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const salutation = getSalutation(hour);
    const savedName  = storage.get(KEYS.userName);
    const nameSuffix = savedName && savedName.trim() ? `, ${savedName.trim()}` : '';

    const el = document.getElementById('greeting');
    if (el) {
      el.innerHTML = `
        <p class="greeting-salutation">${salutation}${nameSuffix}</p>
        <p class="greeting-time">${timeStr}</p>
        <p class="greeting-date">${dateStr}</p>
      `;
    }
  }

  /**
   * Render immediately, then re-render every 60 seconds.
   * Re-reading new Date() on each tick means the salutation is automatically
   * re-evaluated when the hour changes (Req 1.1, 1.9).
   * The interval ID is stored in module scope so it can be cleared if needed.
   */
  function start() {
    render();
    intervalId = setInterval(render, 60_000);
  }

  return { render, start, getSalutation };
})();

/* ============================================================
   Custom Name Component
   ============================================================ */
const name = (() => {
  /**
   * Pre-populate the name input from localStorage on page load.
   * If `dashboard_userName` is absent, leaves the input empty (Req 2.4).
   */
  function load() {
    const stored = storage.get(KEYS.userName);
    const input  = document.getElementById('name-input');
    if (input) {
      input.value = (stored && stored.trim()) ? stored.trim() : '';
    }
  }

  /**
   * Validate and persist the custom name, then update the greeting.
   *
   * - Trims `raw` before any validation.
   * - Non-empty trimmed value (≤ 50 chars): saves to localStorage and
   *   re-renders the greeting (Req 2.2).
   * - Empty / whitespace-only: removes the key, clears the input,
   *   and re-renders the greeting (Req 2.3).
   * - Length > 50 after trim: silently ignored (HTML maxlength guards
   *   this in practice, but we defend in JS too).
   *
   * @param {string} raw - The raw value from the input field.
   */
  function save(raw) {
    const trimmed = (raw || '').trim();
    const input   = document.getElementById('name-input');

    if (trimmed.length > 50) {
      // Guard: over max length — do not save.
      return;
    }

    if (trimmed.length > 0) {
      // Valid non-empty name — persist and update greeting (Req 2.2).
      storage.set(KEYS.userName, trimmed);
      greeting.render();
    } else {
      // Empty / whitespace-only — clear stored name and greeting (Req 2.3).
      storage.remove(KEYS.userName);
      if (input) {
        input.value = '';
      }
      greeting.render();
    }
  }

  return { load, save };
})();

/* ============================================================
   Timer Component
   ============================================================ */
const timer = (() => {
  let remaining         = DEFAULT_POMO * 60;
  let configuredSeconds = DEFAULT_POMO * 60;
  let intervalId        = null;

  // --- Private helpers ---

  /**
   * Format an integer number of seconds as a zero-padded "MM:SS" string.
   * @param {number} totalSeconds
   * @returns {string}
   */
  function _formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /**
   * Write the current `remaining` value to the #timer-display element.
   */
  function _updateDisplay() {
    const el = document.getElementById('timer-display');
    if (el) el.textContent = _formatTime(remaining);
  }

  /**
   * Set Start / Stop / Reset button disabled states.
   * @param {boolean} running - true while the timer interval is active
   */
  function _setButtonStates(running) {
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    if (startBtn) startBtn.disabled = running;
    if (stopBtn)  stopBtn.disabled  = !running;
  }

  /**
   * Called every second by setInterval.
   * Decrements remaining, updates the display, and triggers _complete() at 0.
   */
  function _tick() {
    remaining -= 1;
    _updateDisplay();
    if (remaining <= 0) {
      _complete();
    }
  }

  /**
   * Play an audible beep via the Web Audio API, falling back to an
   * <audio> element if the API is unavailable.
   */
  function _playBeep() {
    try {
      // Web Audio API path (Req 3.6)
      const ctx        = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = ctx.createOscillator();
      const gainNode   = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type      = 'sine';
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);   // A5 tone
      gainNode.gain.setValueAtTime(0.6, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 1.5);
    } catch {
      // Fallback: synthesise a brief tone via an inline data-URI <audio> element.
      // This covers browsers where AudioContext is blocked or unavailable.
      try {
        const audio = document.createElement('audio');
        // A short beep encoded as a minimal WAV data-URI.
        audio.src = 'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAA' +
          'EAAQAAgD4AAAB9AAACABAAZGFhAGQGAAD//wAA//8AAP//AAD//wAA';
        audio.play().catch(() => { /* ignore autoplay block */ });
      } catch {
        // If both audio methods fail, continue silently.
      }
    }
  }

  /**
   * Show the #timer-notification banner with a session-end message.
   */
  function _showNotification() {
    const notif = document.getElementById('timer-notification');
    if (!notif) return;
    notif.textContent = '🍅 Focus session complete! Take a break.';
    notif.hidden = false;
    notif.setAttribute('role', 'alert');
    // Auto-hide after 8 seconds to avoid cluttering the UI.
    setTimeout(() => {
      notif.hidden = true;
      notif.textContent = '';
    }, 8000);
  }

  // --- Public interface ---

  /**
   * Read the configured Pomodoro duration from localStorage, set
   * `configuredSeconds` and `remaining`, update the display, and
   * put the buttons in the initial state (Start enabled, Stop disabled).
   * Req 3.1, 3.9
   */
  function init() {
    const stored  = storage.get(KEYS.pomoDuration);
    const minutes = (Number.isInteger(stored) && stored >= 1 && stored <= 99)
      ? stored
      : DEFAULT_POMO;

    configuredSeconds = minutes * 60;
    remaining         = configuredSeconds;

    _updateDisplay();
    _setButtonStates(false); // Start enabled, Stop disabled (Req 3.9)
  }

  /**
   * Begin the countdown.
   * Guards against double-start by checking intervalId !== null.
   * Req 3.2, 3.7
   */
  function start() {
    if (intervalId !== null) return; // Already running — ignore.

    // Hide any lingering notification when a new session starts.
    const notif = document.getElementById('timer-notification');
    if (notif) notif.hidden = true;

    intervalId = setInterval(_tick, 1000);
    _setButtonStates(true); // Start disabled, Stop enabled (Req 3.7)
  }

  /**
   * Pause the countdown: clear the interval, retain the current display.
   * Req 3.4, 3.8
   */
  function stop() {
    clearInterval(intervalId);
    intervalId = null;
    _setButtonStates(false); // Start enabled, Stop disabled (Req 3.8)
  }

  /**
   * Stop the countdown and restore the timer to the configured duration.
   * Re-reads configuredSeconds so that a freshly saved Pomodoro duration
   * is picked up immediately (called by pomoDuration.save).
   * Req 3.5, 3.8
   */
  function reset() {
    clearInterval(intervalId);
    intervalId = null;

    // Re-read configured duration from localStorage in case it was just updated.
    const stored  = storage.get(KEYS.pomoDuration);
    const minutes = (Number.isInteger(stored) && stored >= 1 && stored <= 99)
      ? stored
      : DEFAULT_POMO;

    configuredSeconds = minutes * 60;
    remaining         = configuredSeconds;

    _updateDisplay();
    _setButtonStates(false); // Start enabled, Stop disabled (Req 3.8)
  }

  /**
   * Called internally when the countdown reaches zero.
   * Clears the interval, enters stopped state, plays audio, shows notification.
   * Req 3.6
   */
  function _complete() {
    clearInterval(intervalId);
    intervalId = null;

    // Ensure display shows 00:00.
    remaining = 0;
    _updateDisplay();
    _setButtonStates(false); // Start enabled, Stop disabled (Req 3.8)

    _playBeep();
    _showNotification();
  }

  return { init, start, stop, reset, _complete };
})();

/* ============================================================
   Pomodoro Duration Component
   ============================================================ */
const pomoDuration = (() => {
  /**
   * Validate that a value is a whole integer in the range 1–99 inclusive.
   * @param {*} val - The value to validate (may be any type).
   * @returns {boolean}
   */
  function _isValidDuration(val) {
    return Number.isInteger(val) && val >= 1 && val <= 99;
  }

  /**
   * Read `dashboard_pomoDuration` from localStorage, validate it as an
   * integer 1–99, and populate the `#pomo-input` field.
   * Defaults to DEFAULT_POMO (25) when the key is absent or invalid (Req 4.4).
   */
  function load() {
    const stored  = storage.get(KEYS.pomoDuration);
    const minutes = _isValidDuration(stored) ? stored : DEFAULT_POMO;
    const input   = document.getElementById('pomo-input');
    if (input) {
      input.value = minutes;
    }
  }

  /**
   * Parse `raw` as an integer, validate 1–99, and persist.
   *
   * - Valid value: writes to `dashboard_pomoDuration` and calls `timer.reset()`
   *   so the timer immediately reflects the new duration (Req 4.2).
   * - Invalid value: shows the inline `#pomo-error` message and reverts the
   *   input to the last valid saved duration, or DEFAULT_POMO if none exists
   *   (Req 4.3).
   *
   * @param {string|number} raw - The raw value from the duration input field.
   */
  function save(raw) {
    const parsed  = parseInt(raw, 10);
    const input   = document.getElementById('pomo-input');
    const errorEl = document.getElementById('pomo-error');

    if (_isValidDuration(parsed)) {
      // --- Valid path ---
      // Hide any previously shown error.
      if (errorEl) {
        errorEl.hidden      = true;
        errorEl.textContent = '';
      }
      try {
        storage.set(KEYS.pomoDuration, parsed);
      } catch {
        // localStorage write failed — show error, revert.
        _showError(errorEl, input);
        return;
      }
      // Apply the new duration to the timer (Req 4.2).
      timer.reset();
    } else {
      // --- Invalid path ---
      _showError(errorEl, input);
    }
  }

  /**
   * Display the inline validation error and revert the input to the last
   * valid saved value (or DEFAULT_POMO if no valid value has been saved).
   *
   * @param {HTMLElement|null} errorEl - The #pomo-error span.
   * @param {HTMLElement|null} input   - The #pomo-input field.
   */
  function _showError(errorEl, input) {
    if (errorEl) {
      errorEl.textContent = 'Please enter a whole number between 1 and 99.';
      errorEl.hidden      = false;
    }
    // Revert to the last valid stored value, or the default.
    const stored  = storage.get(KEYS.pomoDuration);
    const fallback = _isValidDuration(stored) ? stored : DEFAULT_POMO;
    if (input) {
      input.value = fallback;
    }
  }

  return { load, save };
})();

/* ============================================================
   To-Do List Component
   ============================================================ */
const todo = (() => {
  function load() {
    // stub — implemented in task 9.1
    return [];
  }

  function save(tasks) {
    // stub — implemented in task 9.1
  }

  function render(tasks, sortOrder) {
    // stub — implemented in task 10.4
  }

  function addTask(title) {
    // stub — implemented in task 9.1
  }

  function editTask(id, newTitle) {
    // stub — implemented in task 10.7
  }

  function toggleComplete(id) {
    // stub — implemented in task 10.5
  }

  function deleteTask(id) {
    // stub — implemented in task 10.5
  }

  function sort(tasks, order) {
    // stub — implemented in task 10.1
    return [...tasks];
  }

  return { load, save, render, addTask, editTask, toggleComplete, deleteTask, sort };
})();

/* ============================================================
   Quick Links Component
   ============================================================ */
const links = (() => {
  function load() {
    // stub — implemented in task 12.1
    return [];
  }

  function save(linksList) {
    // stub — implemented in task 12.1
  }

  function render(linksList) {
    // stub — implemented in task 12.2
  }

  function addLink(label, url) {
    // stub — implemented in task 12.1
  }

  function deleteLink(id) {
    // stub — implemented in task 12.1
  }

  return { load, save, render, addLink, deleteLink };
})();

/* ============================================================
   Theme Component
   ============================================================ */
const theme = (() => {
  const VALID_THEMES = new Set(['light', 'dark']);

  /**
   * Read `dashboard_theme` from localStorage and apply it to the <html>
   * element's `data-theme` attribute.  Defaults to "light" when the key
   * is absent or contains an unrecognised value (Req 10.4).
   */
  function load() {
    const stored = storage.get(KEYS.theme);
    const active = VALID_THEMES.has(stored) ? stored : DEFAULT_THEME;
    document.documentElement.setAttribute('data-theme', active);
    _syncToggleIcon(active);
  }

  /**
   * Flip the active theme between "light" and "dark".
   *
   * - Reads the current `data-theme` attribute from <html> so the in-memory
   *   state is always derived from the DOM (single source of truth).
   * - Applies the new theme immediately — no page reload needed (Req 10.2).
   * - Persists the new value to localStorage (Req 10.3).
   * - If the localStorage write fails, the visual change is kept for the
   *   current session; the next load will fall back to "light" (Req 10.6).
   * - Updates the toggle button icon (Req 10.5).
   */
  function toggle() {
    const current = document.documentElement.getAttribute('data-theme') || DEFAULT_THEME;
    const next    = current === 'dark' ? 'light' : 'dark';

    // Apply immediately — works even when localStorage is unavailable.
    document.documentElement.setAttribute('data-theme', next);
    _syncToggleIcon(next);

    // Persist — failure is non-fatal (Req 10.6).
    try {
      storage.set(KEYS.theme, next);
    } catch {
      // localStorage write failed; theme is applied for this session only.
      // On next load, load() will default to "light" since the key wasn't saved.
    }
  }

  /**
   * Update the #theme-toggle button to reflect the active theme.
   * Shows ☀️ (sun) in light mode, 🌙 (moon) in dark mode.
   * Also updates aria-pressed to reflect the "dark mode on" semantic.
   */
  function _syncToggleIcon(activeTheme) {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    if (activeTheme === 'dark') {
      btn.textContent = '🌙';
      btn.setAttribute('aria-pressed', 'true');
      btn.setAttribute('aria-label', 'Switch to light theme');
    } else {
      btn.textContent = '☀️';
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Switch to dark theme');
    }
  }

  return { load, toggle };
})();

/* ============================================================
   Init — DOMContentLoaded
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  // Apply stored theme before anything else renders.
  theme.load();

  // Start greeting — renders immediately, then refreshes every 60 seconds.
  greeting.start();

  // Load stored custom name into the input field (Req 2.4).
  name.load();

  // Attach name form submit listener (Req 2.2, 2.3).
  const nameForm = document.getElementById('name-form-el');
  if (nameForm) {
    nameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('name-input');
      name.save(input ? input.value : '');
    });
  }

  // Initialise timer — sets display and button states (Req 3.1, 3.9).
  timer.init();

  // Attach timer button listeners (Req 3.2, 3.4, 3.5).
  const startBtn = document.getElementById('timer-start');
  const stopBtn  = document.getElementById('timer-stop');
  const resetBtn = document.getElementById('timer-reset');
  if (startBtn) startBtn.addEventListener('click', () => timer.start());
  if (stopBtn)  stopBtn.addEventListener('click',  () => timer.stop());
  if (resetBtn) resetBtn.addEventListener('click', () => timer.reset());

  // Attach Pomodoro duration form submit listener (Req 4.2, 4.3).
  const pomoForm = document.getElementById('pomo-form-el');
  if (pomoForm) {
    pomoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('pomo-input');
      pomoDuration.save(input ? input.value : '');
    });
  }

  // Load stored Pomodoro duration into the input field.
  pomoDuration.load();

  // stub — full wiring implemented in task 13.1
  // Attach theme toggle listener.
  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => theme.toggle());
  }
});

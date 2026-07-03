const fs = require('fs');
const path = require('path');

const STATE_FILE = process.env.BOT_STATE_FILE || path.join(process.cwd(), '.bot_state.json');

let state = { pendingConteos: {} };

function loadState() {
  try {
    if (!fs.existsSync(STATE_FILE)) return;

    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      state = {
        pendingConteos: parsed.pendingConteos && typeof parsed.pendingConteos === 'object'
          ? parsed.pendingConteos
          : {},
      };
    }
  } catch (error) {
    console.warn(`[state] no se pudo leer ${STATE_FILE}: ${error.message}`);
    state = { pendingConteos: {} };
  }
}

function saveState() {
  const directory = path.dirname(STATE_FILE);
  fs.mkdirSync(directory, { recursive: true });

  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2));
  fs.renameSync(tmpFile, STATE_FILE);
}

function setPendingConteo(chatId, data) {
  state.pendingConteos[chatId] = {
    ...data,
    savedAt: new Date().toISOString(),
  };
  saveState();
}

function getPendingConteo(chatId) {
  return state.pendingConteos[chatId] || null;
}

function clearPendingConteo(chatId) {
  delete state.pendingConteos[chatId];
  saveState();
}

function getPendingStatus() {
  return {
    stateFile: STATE_FILE,
    pendingConteos: Object.keys(state.pendingConteos).length,
  };
}

loadState();

module.exports = {
  setPendingConteo,
  getPendingConteo,
  clearPendingConteo,
  getPendingStatus,
};

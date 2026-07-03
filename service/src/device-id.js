const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DEVICE_FILE = process.env.BOT_DEVICE_FILE || path.join(process.cwd(), '.bot_device_id');

function createDeviceId() {
  return `device_${crypto.randomBytes(24).toString('base64url')}`;
}

function getDeviceId() {
  if (process.env.BOT_DEVICE_ID) return process.env.BOT_DEVICE_ID;

  try {
    if (fs.existsSync(DEVICE_FILE)) {
      const existing = fs.readFileSync(DEVICE_FILE, 'utf8').trim();
      if (existing) return existing;
    }

    const deviceId = createDeviceId();
    fs.writeFileSync(DEVICE_FILE, `${deviceId}\n`, { flag: 'wx' });
    return deviceId;
  } catch (error) {
    console.warn(`[device] no se pudo persistir device id: ${error.message}`);
    return createDeviceId();
  }
}

function getDeviceLabel() {
  return process.env.BOT_DEVICE_LABEL || `${os.hostname()}:${process.pid}`;
}

module.exports = {
  getDeviceId,
  getDeviceLabel,
};

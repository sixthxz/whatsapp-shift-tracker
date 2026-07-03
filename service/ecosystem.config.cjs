const path = require('path');

module.exports = {
  apps: [
    {
      name: 'lurnelly',
      script: 'index.js',
      cwd: __dirname,
      autorestart: true,
      watch: false,
      max_restarts: 10,
      restart_delay: 5000,
      time: true,
      env: {
        NODE_ENV: 'production',
        // Debe coincidir con PUPPETEER_CACHE_DIR de install-service.bat,
        // si no, Puppeteer busca Chrome en ~/.cache/puppeteer y no lo encuentra.
        PUPPETEER_CACHE_DIR: path.join(__dirname, '.puppeteer-cache'),
      },
    },
  ],
};

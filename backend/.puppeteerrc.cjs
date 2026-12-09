const path = require('path');

module.exports = {
  // Keep Chrome with the backend build so Render can see it at runtime.
  cacheDirectory: path.join(__dirname, '.cache', 'puppeteer'),
};

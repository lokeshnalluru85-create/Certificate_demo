const fs = require('fs');
const path = require('path');
const os = require('os');
const puppeteer = require('puppeteer');
const {
  renderCertificateHtml,
  CERT_WIDTH,
  CERT_HEIGHT,
} = require('./certificateTemplate');

let browserPromise = null;

const findChromeExecutable = () => {
  if (
    process.env.PUPPETEER_EXECUTABLE_PATH &&
    fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)
  ) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  // Prefer Puppeteer's own resolved path so custom cache locations used by
  // Render and other hosts are handled consistently.
  try {
    const puppeteerPath = puppeteer.executablePath();
    if (fs.existsSync(puppeteerPath)) return puppeteerPath;
  } catch (_error) {
    // Fall back to the common cache locations below when Chrome is not found.
  }

  const caches = [
    process.env.PUPPETEER_CACHE_DIR,
    path.resolve(__dirname, '../.cache/puppeteer'),
    path.join(os.homedir(), '.cache', 'puppeteer'),
    process.env.TEMP ? path.join(process.env.TEMP, 'puppeteer') : null,
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Temp')
      : null,
  ].filter(Boolean);

  for (const cacheRoot of caches) {
    const chromeRoot = path.join(cacheRoot, 'chrome');
    if (!fs.existsSync(chromeRoot)) continue;
    const versions = fs.readdirSync(chromeRoot);
    for (const version of versions) {
      const winExe = path.join(
        chromeRoot,
        version,
        'chrome-win64',
        'chrome.exe'
      );
      const linuxExe = path.join(
        chromeRoot,
        version,
        'chrome-linux64',
        'chrome'
      );
      if (fs.existsSync(winExe)) return winExe;
      if (fs.existsSync(linuxExe)) return linuxExe;
    }
  }
  return undefined;
};

const getBrowser = async () => {
  if (!browserPromise) {
    const executablePath = findChromeExecutable();
    browserPromise = puppeteer
      .launch({
        headless: true,
        executablePath,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--font-render-hinting=medium',
        ],
      })
      .catch((error) => {
        browserPromise = null;
        throw error;
      });
  }
  return browserPromise;
};

/**
 * Generate PDF from the SAME HTML/CSS template used for preview.
 * Page size matches the fixed certificate canvas exactly (no extra margins).
 */
const generateCertificatePdf = async (certificateData) => {
  const html = renderCertificateHtml(certificateData);
  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    await page.setViewport({
      width: CERT_WIDTH,
      height: CERT_HEIGHT,
      deviceScaleFactor: 2,
    });

    await page.setContent(html, {
      waitUntil: ['load', 'networkidle0'],
      timeout: 60000,
    });

    // Do not generate a PDF until embedded student/QR images are decoded.
    await page.waitForFunction(
      () => Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
      { timeout: 15000 }
    );

    await page.evaluateHandle('document.fonts.ready');

    // Ensure the certificate fills the page with no overflow/whitespace
    await page.evaluate(({ width, height }) => {
      document.documentElement.style.margin = '0';
      document.body.style.margin = '0';
      document.body.style.width = `${width}px`;
      document.body.style.height = `${height}px`;
    }, { width: CERT_WIDTH, height: CERT_HEIGHT });

    const pdfBuffer = await page.pdf({
      width: `${CERT_WIDTH}px`,
      height: `${CERT_HEIGHT}px`,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
      pageRanges: '1',
      scale: 1,
    });

    return Buffer.from(pdfBuffer);
  } finally {
    await page.close();
  }
};

const closeBrowser = async () => {
  if (browserPromise) {
    const browser = await browserPromise;
    await browser.close();
    browserPromise = null;
  }
};

module.exports = {
  generateCertificatePdf,
  closeBrowser,
  renderCertificateHtml,
  CERT_WIDTH,
  CERT_HEIGHT,
};

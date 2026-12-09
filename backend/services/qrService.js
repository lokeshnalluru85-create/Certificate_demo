const QRCode = require('qrcode');

/**
 * Build public verification URL. Never embeds localhost when FRONTEND_URL
 * is a production domain.
 */
const buildVerificationUrl = (certificateId) => {
  const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(
    /\/$/,
    ''
  );
  return `${base}/verify/${certificateId}`;
};

const generateQrDataUrl = async (url) => {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: 'M',
    type: 'image/png',
    margin: 1,
    width: 220,
    color: {
      dark: '#1a1a1a',
      light: '#ffffff',
    },
  });
};

module.exports = { buildVerificationUrl, generateQrDataUrl };

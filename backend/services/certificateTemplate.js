const fs = require('fs');
const path = require('path');

const CERT_WIDTH = 1536;
const CERT_HEIGHT = 1024;
const TEMPLATE_PATH = path.resolve(__dirname, '../assets/final_cert.png');
const TEMPLATE_DATA_URL = fs.existsSync(TEMPLATE_PATH)
  ? `data:image/png;base64,${fs.readFileSync(TEMPLATE_PATH).toString('base64')}`
  : '';

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderCertificateHtml = (data = {}) => {
  const {
    studentName = '',
    percentage = '',
    photoDataUrl = '',
    qrCodeDataUrl = '',
    courseName = 'Privacy and Security in Online Social Media',
    rollNo = 'NPTEL25CS79S1530061586',
    certificateId = '',
  } = data;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Astrayu Certificate - ${escapeHtml(certificateId)}</title>
<style>
  @page { size: ${CERT_WIDTH}px ${CERT_HEIGHT}px; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${CERT_WIDTH}px; height: ${CERT_HEIGHT}px; overflow: hidden; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #111; }
  .certificate { position: relative; width: ${CERT_WIDTH}px; height: ${CERT_HEIGHT}px; background: #fff url('${TEMPLATE_DATA_URL}') center / 100% 100% no-repeat; overflow: hidden; }
  .photo { position: absolute; right: 5.5%; top: 26.4%; width: 9%; height: 15%; border: 2px solid #b89543; object-fit: cover; background: #eee; }
  .student { position: absolute; top: 28.6%; left: 20%; width: 60%; min-height: 42px; display: flex; align-items: center; justify-content: center; padding: 4px 12px; background: #fff; color: #111; text-align: center; text-transform: uppercase; overflow-wrap: anywhere; font: bold 30px Arial, sans-serif; }
  .course { position: absolute; top: 38%; left: 18%; width: 64%; min-height: 44px; display: flex; align-items: center; justify-content: center; padding: 4px 12px; background: #fff; color: #111; text-align: center; font: bold 32px Arial, sans-serif; }
  .percentage { position: absolute; top: 43.1%; left: 60.8%; width: 5%; height: 5%; display: flex; align-items: center; justify-content: center; color: #111; font: bold 25px Arial, sans-serif; }
  .assignment-score { position: absolute; left: 43.8%; top: 48.4%; width: 9%; height: 6.8%; display: flex; align-items: center; justify-content: center; color: #111; font: 20px Georgia, serif; }
  .exam-score { position: absolute; left: 71.2%; top: 48.4%; width: 8.2%; height: 6.8%; display: flex; align-items: center; justify-content: center; color: #111; font: 20px Georgia, serif; }
  .candidate-count { position: absolute; left: 74.7%; top: 60.4%; width: 12%; color: #111; font: bold 19px Georgia, serif; }
  .roll-no { position: absolute; left: 11.5%; top: 91.1%; width: 36%; height: 5%; display: flex; align-items: center; padding-left: 0; color: #fff; font: 18px Arial, sans-serif; white-space: nowrap; }
  .verify { position: absolute; left: 50%; top: 91.2%; width: 260px; transform: translateX(-50%); display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 8px; color: #fff; text-align: left; font: bold 12px Arial, sans-serif; }
  .verify img { width: 46px; height: 46px; padding: 2px; background: #fff; }
</style></head>
<body><main class="certificate">
  ${photoDataUrl ? `<img class="photo" src="${photoDataUrl}" alt="Student photograph">` : ''}
  <div class="student">${escapeHtml(studentName)}</div>
  <div class="course">${escapeHtml(courseName)}</div>
  <div class="percentage">${escapeHtml(percentage)}</div>
  <div class="assignment-score">15/25</div>
  <div class="exam-score">30/75</div>
  <div class="candidate-count">10457</div>
  <div class="roll-no">${escapeHtml(rollNo)}</div>
  ${qrCodeDataUrl ? `<div class="verify"><span>To verify the certificate</span><img src="${qrCodeDataUrl}" alt="Verification QR code"></div>` : ''}
</main></body></html>`;
};

module.exports = { renderCertificateHtml, escapeHtml, CERT_WIDTH, CERT_HEIGHT };

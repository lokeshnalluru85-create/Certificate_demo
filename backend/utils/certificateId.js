const Certificate = require('../models/Certificate');

/**
 * Generate unique IDs like AST-2026-0001
 */
const generateCertificateId = async () => {
  const year = new Date().getFullYear();
  const prefix = `AST-${year}-`;

  const latest = await Certificate.findOne({
    certificateId: new RegExp(`^${prefix}\\d{4}$`),
  })
    .sort({ certificateId: -1 })
    .select('certificateId')
    .lean();

  let next = 1;
  if (latest?.certificateId) {
    const parts = latest.certificateId.split('-');
    const num = parseInt(parts[2], 10);
    if (!Number.isNaN(num)) next = num + 1;
  }

  // Retry a few times in case of race
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `${prefix}${String(next + attempt).padStart(4, '0')}`;
    const exists = await Certificate.exists({ certificateId: candidate });
    if (!exists) return candidate;
  }

  throw new Error('Unable to allocate a unique certificate ID');
};

module.exports = { generateCertificateId };

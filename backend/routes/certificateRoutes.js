const express = require('express');
const {
  generateCertificate,
  getCertificate,
  verifyCertificate,
  downloadPdf,
  streamPhoto,
  getPreviewHtml,
} = require('../controllers/certificateController');
const { protect } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

const router = express.Router();

router.post('/generate', protect, uploadPhoto, generateCertificate);
router.get('/:id/verify', verifyCertificate);
router.get('/:id/pdf', downloadPdf);
router.get('/:id/photo', streamPhoto);
router.get('/:id/preview', getPreviewHtml);
router.get('/:id', getCertificate);

module.exports = router;

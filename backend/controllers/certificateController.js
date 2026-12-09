const Certificate = require('../models/Certificate');
const { generateCertificateId } = require('../utils/certificateId');
const { buildVerificationUrl, generateQrDataUrl } = require('../services/qrService');
const { generateCertificatePdf, renderCertificateHtml } = require('../services/pdfService');
const {
  uploadFile,
  downloadFileBuffer,
  streamFileToResponse,
  getFileMetadata,
  deleteFile,
  isDriveEnabled,
} = require('../services/storageService');

const bufferToDataUrl = (buffer, mime = 'image/jpeg') =>
  `data:${mime === 'image/jpg' ? 'image/jpeg' : mime};base64,${buffer.toString('base64')}`;
const DEMO_ROLL_NO = 'NPTEL25CS79S1530061586';
const DEMO_COURSE_NAME = 'Privacy and Security in Online Social Media';

const backendBase = () =>
  (process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`).replace(
    /\/$/,
    ''
  );

const toPublicCertificate = (doc) => ({
  certificateId: doc.certificateId,
  studentName: doc.studentName,
  rollNo: doc.rollNo || DEMO_ROLL_NO,
  percentage: doc.percentage,
  photoUrl: doc.photoUrl,
  pdfUrl: doc.pdfUrl,
  verificationUrl: doc.verificationUrl,
  verificationStatus: doc.verificationStatus,
  courseName: doc.courseName,
  courseCode: doc.courseCode,
  issueDate: doc.issueDate,
  createdAt: doc.createdAt,
  qrCodeDataUrl: doc.qrCodeDataUrl,
  storageProvider: doc.storageProvider,
  photoDriveFileId: doc.photoDriveFileId || undefined,
  pdfDriveFileId: doc.pdfDriveFileId || undefined,
});

const resolvePhotoFileId = (certificate) =>
  certificate.photoDriveFileId ||
  (certificate.photoKey?.startsWith('local:') ? certificate.photoKey : '') ||
  '';

const resolvePdfFileId = (certificate) =>
  certificate.pdfDriveFileId ||
  (certificate.pdfKey?.startsWith('local:') ? certificate.pdfKey : '') ||
  '';

const generateCertificate = async (req, res) => {
  let uploadedPhotoId = null;
  let uploadedPdfId = null;

  try {
    const studentName = (req.body.studentName || '').trim();
    const percentageRaw = req.body.percentage;
    const percentage = Number(percentageRaw);

    if (!studentName) {
      return res.status(400).json({ success: false, message: 'Student name is required' });
    }
    if (studentName.length > 120) {
      return res.status(400).json({ success: false, message: 'Student name is too long' });
    }
    if (Number.isNaN(percentage) || percentage < 0 || percentage > 100) {
      return res.status(400).json({
        success: false,
        message: 'Percentage must be a number between 0 and 100',
      });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Student photograph is required' });
    }

    const certificateId = await generateCertificateId();
    const verificationUrl = buildVerificationUrl(certificateId);
    const qrCodeDataUrl = await generateQrDataUrl(verificationUrl);

    const photoExt =
      req.file.mimetype === 'image/png'
        ? 'png'
        : req.file.mimetype === 'image/webp'
          ? 'webp'
          : 'jpg';
    const photoFileName = `${certificateId}-photo.${photoExt}`;

    const photoUpload = await uploadFile({
      buffer: req.file.buffer,
      fileName: photoFileName,
      mimeType: req.file.mimetype,
      kind: 'photos',
    });
    uploadedPhotoId = photoUpload.fileId;

    // Use the exact photo stored for this certificate so PDF generation and
    // later QR verification render the same Google Drive file.
    const storedPhotoBuffer = await downloadFileBuffer(photoUpload.fileId);
    if (!storedPhotoBuffer) {
      throw new Error('Uploaded student photo could not be retrieved from storage');
    }
    const photoDataUrl = bufferToDataUrl(
      storedPhotoBuffer,
      photoUpload.mimeType || req.file.mimetype
    );
    const issueDate = new Date();

    const certPayload = {
      studentName,
      percentage,
      photoDataUrl,
      certificateId,
      qrCodeDataUrl,
      courseName: DEMO_COURSE_NAME,
      courseCode: 'AST-PSOSM-DEMO',
      rollNo: DEMO_ROLL_NO,
      issueDate,
    };

    const pdfBuffer = await generateCertificatePdf(certPayload);
    const pdfFileName = `${certificateId}.pdf`;
    const pdfUpload = await uploadFile({
      buffer: pdfBuffer,
      fileName: pdfFileName,
      mimeType: 'application/pdf',
      kind: 'pdfs',
    });
    uploadedPdfId = pdfUpload.fileId;

    const apiPhotoUrl = `${backendBase()}/api/certificates/${certificateId}/photo`;
    const apiPdfUrl = `${backendBase()}/api/certificates/${certificateId}/pdf`;

    const certificate = await Certificate.create({
      certificateId,
      studentName,
      rollNo: certPayload.rollNo,
      percentage,
      photoUrl: apiPhotoUrl,
      pdfUrl: apiPdfUrl,
      photoDriveFileId: photoUpload.storage === 'drive' ? photoUpload.fileId : '',
      pdfDriveFileId: pdfUpload.storage === 'drive' ? pdfUpload.fileId : '',
      photoMeta: {
        fileId: photoUpload.fileId,
        fileName: photoUpload.fileName,
        mimeType: photoUpload.mimeType,
        size: photoUpload.size,
        uploadedAt: photoUpload.uploadedAt,
      },
      pdfMeta: {
        fileId: pdfUpload.fileId,
        fileName: pdfUpload.fileName,
        mimeType: pdfUpload.mimeType,
        size: pdfUpload.size,
        uploadedAt: pdfUpload.uploadedAt,
      },
      // Keep local ids in legacy fields for local fallback reads
      photoKey: photoUpload.storage === 'local' ? photoUpload.fileId : '',
      pdfKey: pdfUpload.storage === 'local' ? pdfUpload.fileId : '',
      storageProvider: photoUpload.storage === 'drive' && pdfUpload.storage === 'drive'
        ? 'drive'
        : 'local',
      qrCodeDataUrl,
      verificationUrl,
      verificationStatus: 'VALID',
      courseName: certPayload.courseName,
      courseCode: certPayload.courseCode,
      issueDate,
    });

    const html = renderCertificateHtml(certPayload);

    return res.status(201).json({
      success: true,
      certificate: toPublicCertificate(certificate),
      previewHtml: html,
      storage: {
        driveEnabled: isDriveEnabled(),
        photo: photoUpload.storage,
        pdf: pdfUpload.storage,
        photoDriveFileId: certificate.photoDriveFileId || null,
        pdfDriveFileId: certificate.pdfDriveFileId || null,
      },
    });
  } catch (error) {
    console.error('[Certificate] generate error:', error);

    // Best-effort cleanup of orphaned Drive/local uploads
    try {
      if (uploadedPdfId) await deleteFile(uploadedPdfId);
      if (uploadedPhotoId) await deleteFile(uploadedPhotoId);
    } catch (cleanupError) {
      console.error('[Certificate] cleanup error:', cleanupError.message);
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate certificate ID. Please try again.',
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate certificate',
    });
  }
};

const getCertificate = async (req, res) => {
  try {
    const id = (req.params.id || '').toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: id }).lean();
    if (!certificate) {
      return res.status(404).json({ success: false, message: 'CERTIFICATE NOT FOUND' });
    }

    return res.json({
      success: true,
      certificate: toPublicCertificate(certificate),
    });
  } catch (error) {
    console.error('[Certificate] get error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch certificate' });
  }
};

const verifyCertificate = async (req, res) => {
  try {
    const id = (req.params.id || '').toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: id }).lean();

    if (!certificate || certificate.verificationStatus !== 'VALID') {
      return res.status(404).json({
        success: false,
        valid: false,
        message: 'CERTIFICATE NOT FOUND',
      });
    }

    return res.json({
      success: true,
      valid: true,
      message: 'VALID ASTRAYU DEMO CERTIFICATE',
      certificate: {
        certificateId: certificate.certificateId,
        studentName: certificate.studentName,
        rollNo: certificate.rollNo || DEMO_ROLL_NO,
        percentage: certificate.percentage,
        photoUrl: certificate.photoUrl,
        courseName: DEMO_COURSE_NAME,
        courseCode: 'AST-PSOSM-DEMO',
        issueDate: certificate.issueDate,
        verificationStatus: 'VALID ASTRAYU DEMO CERTIFICATE',
        verificationUrl: certificate.verificationUrl,
        qrCodeDataUrl: certificate.qrCodeDataUrl,
        pdfUrl: certificate.pdfUrl,
      },
    });
  } catch (error) {
    console.error('[Certificate] verify error:', error);
    return res.status(500).json({ success: false, message: 'Verification failed' });
  }
};

const downloadPdf = async (req, res) => {
  try {
    const id = (req.params.id || '').toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: id });
    if (!certificate) {
      return res.status(404).json({ success: false, message: 'CERTIFICATE NOT FOUND' });
    }

    const fileId = resolvePdfFileId(certificate);
    if (!fileId) {
      return res.status(404).json({
        success: false,
        message: 'PDF file reference missing for this certificate',
      });
    }

    const meta = await getFileMetadata(fileId);
    if (!meta) {
      return res.status(404).json({
        success: false,
        message: 'PDF file not found in storage',
      });
    }

    const disposition = req.query.view === '1' ? 'inline' : 'attachment';
    return streamFileToResponse(fileId, res, {
      fileName: certificate.pdfMeta?.fileName || `${certificate.certificateId}.pdf`,
      mimeType: 'application/pdf',
      disposition,
    });
  } catch (error) {
    console.error('[Certificate] pdf error:', error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to download PDF',
      });
    }
    return undefined;
  }
};

const streamPhoto = async (req, res) => {
  try {
    const id = (req.params.id || '').toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: id });
    if (!certificate) {
      return res.status(404).json({ success: false, message: 'CERTIFICATE NOT FOUND' });
    }

    const fileId = resolvePhotoFileId(certificate);
    if (!fileId) {
      return res.status(404).json({
        success: false,
        message: 'Photo file reference missing for this certificate',
      });
    }

    const meta = await getFileMetadata(fileId);
    if (!meta) {
      return res.status(404).json({
        success: false,
        message: 'Photo file not found in storage',
      });
    }

    return streamFileToResponse(fileId, res, {
      fileName: certificate.photoMeta?.fileName || `${certificate.certificateId}-photo`,
      mimeType: certificate.photoMeta?.mimeType || meta.mimeType || 'image/jpeg',
      disposition: 'inline',
    });
  } catch (error) {
    console.error('[Certificate] photo error:', error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to load photo',
      });
    }
    return undefined;
  }
};

const getPreviewHtml = async (req, res) => {
  try {
    const id = (req.params.id || '').toUpperCase();
    const certificate = await Certificate.findOne({ certificateId: id }).lean();
    if (!certificate) {
      return res.status(404).send('<h1>CERTIFICATE NOT FOUND</h1>');
    }

    let photoDataUrl = '';
    const fileId = resolvePhotoFileId(certificate);
    if (fileId) {
      const photoBuf = await downloadFileBuffer(fileId);
      if (photoBuf) {
        const mime =
          certificate.photoMeta?.mimeType ||
          (String(fileId).endsWith('.png')
            ? 'image/png'
            : String(fileId).endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg');
        photoDataUrl = bufferToDataUrl(photoBuf, mime);
      }
    }

    if (!photoDataUrl && certificate.photoUrl?.startsWith('data:')) {
      photoDataUrl = certificate.photoUrl;
    } else if (!photoDataUrl && certificate.photoUrl) {
      // Fall back to backend photo stream URL (works inside preview HTML when absolute)
      photoDataUrl = certificate.photoUrl;
    }

    const html = renderCertificateHtml({
      studentName: certificate.studentName,
      rollNo: certificate.rollNo || DEMO_ROLL_NO,
      percentage: certificate.percentage,
      photoDataUrl,
      certificateId: certificate.certificateId,
      qrCodeDataUrl: certificate.qrCodeDataUrl,
      courseName: DEMO_COURSE_NAME,
      courseCode: 'AST-PSOSM-DEMO',
      issueDate: certificate.issueDate,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (error) {
    console.error('[Certificate] preview error:', error);
    return res.status(500).send('<h1>Failed to render certificate</h1>');
  }
};

module.exports = {
  generateCertificate,
  getCertificate,
  verifyCertificate,
  downloadPdf,
  streamPhoto,
  getPreviewHtml,
};

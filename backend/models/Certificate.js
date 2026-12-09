const mongoose = require('mongoose');

const driveFileFields = {
  fileId: { type: String, default: '' },
  fileName: { type: String, default: '' },
  mimeType: { type: String, default: '' },
  size: { type: Number, default: 0 },
  uploadedAt: { type: Date },
};

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    rollNo: {
      type: String,
      default: 'NPTEL25CS79S1530061586',
      trim: true,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    // API URLs served by this backend (never raw private Drive URLs)
    photoUrl: {
      type: String,
      required: true,
    },
    pdfUrl: {
      type: String,
      default: '',
    },
    // Google Drive file IDs
    photoDriveFileId: {
      type: String,
      default: '',
      index: true,
    },
    pdfDriveFileId: {
      type: String,
      default: '',
      index: true,
    },
    photoMeta: driveFileFields,
    pdfMeta: driveFileFields,
    // Legacy keys kept for older records created before Drive migration
    photoKey: {
      type: String,
      default: '',
    },
    pdfKey: {
      type: String,
      default: '',
    },
    storageProvider: {
      type: String,
      enum: ['drive', 'local'],
      default: 'local',
    },
    qrCodeDataUrl: {
      type: String,
      default: '',
    },
    verificationUrl: {
      type: String,
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ['VALID', 'REVOKED'],
      default: 'VALID',
    },
    courseName: {
      type: String,
      default: 'Privacy and Security in Online Social Media',
    },
    courseCode: {
      type: String,
      default: 'AST-PSOSM-DEMO',
    },
    issueDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Certificate', certificateSchema);

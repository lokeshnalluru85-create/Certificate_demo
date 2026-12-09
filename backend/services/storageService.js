const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const {
  getDriveClient,
  getFolderId,
  isDriveConfigured,
} = require('../config/googleDrive');

const LOCAL_PHOTO_DIR = path.join(__dirname, '..', 'uploads', 'photos');
const LOCAL_PDF_DIR = path.join(__dirname, '..', 'uploads', 'pdfs');

const ensureLocalDirs = () => {
  [LOCAL_PHOTO_DIR, LOCAL_PDF_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
};

const isDriveEnabled = () => isDriveConfigured();

const bufferToStream = (buffer) => {
  const stream = new Readable();
  stream.push(buffer);
  stream.push(null);
  return stream;
};

/**
 * Upload a buffer to Google Drive (preferred) or local disk fallback.
 * Returns Drive metadata when Drive is enabled.
 */
const uploadFile = async ({
  buffer,
  fileName,
  mimeType,
  kind = 'photos', // photos | pdfs
}) => {
  ensureLocalDirs();

  if (isDriveEnabled()) {
    try {
      const drive = getDriveClient();
      const folderId = getFolderId();

      const response = await drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
        },
        media: {
          mimeType,
          body: bufferToStream(buffer),
        },
        fields: 'id, name, mimeType, size, createdTime, webViewLink',
        supportsAllDrives: true,
      });

      const file = response.data;
      return {
        storage: 'drive',
        fileId: file.id,
        fileName: file.name || fileName,
        mimeType: file.mimeType || mimeType,
        size: Number(file.size || buffer.length),
        uploadedAt: file.createdTime ? new Date(file.createdTime) : new Date(),
        webViewLink: file.webViewLink || '',
      };
    } catch (error) {
      const message = error?.message || 'Google Drive upload failed';
      console.error('[Storage] Drive upload failed:', message);
      throw new Error(`Google Drive upload failed: ${message}`);
    }
  }

  // Local fallback for development when Drive credentials are missing
  const folder = kind === 'pdfs' ? LOCAL_PDF_DIR : LOCAL_PHOTO_DIR;
  const localPath = path.join(folder, fileName);
  fs.writeFileSync(localPath, buffer);

  const base = (
    process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`
  ).replace(/\/$/, '');

  return {
    storage: 'local',
    fileId: `local:${kind}/${fileName}`,
    fileName,
    mimeType,
    size: buffer.length,
    uploadedAt: new Date(),
    localPath,
    localUrl: `${base}/uploads/${kind}/${fileName}`,
  };
};

const getFileMetadata = async (fileId) => {
  if (!fileId) return null;

  if (String(fileId).startsWith('local:')) {
    const relative = String(fileId).replace(/^local:/, '');
    const localPath = path.join(__dirname, '..', 'uploads', relative);
    if (!fs.existsSync(localPath)) return null;
    const stat = fs.statSync(localPath);
    return {
      id: fileId,
      name: path.basename(localPath),
      size: stat.size,
      mimeType: relative.endsWith('.pdf')
        ? 'application/pdf'
        : 'application/octet-stream',
      storage: 'local',
    };
  }

  if (!isDriveEnabled()) return null;

  try {
    const drive = getDriveClient();
    const response = await drive.files.get({
      fileId,
      fields: 'id, name, mimeType, size, createdTime, trashed',
      supportsAllDrives: true,
    });
    if (response.data.trashed) return null;
    return { ...response.data, storage: 'drive' };
  } catch (error) {
    if (error?.code === 404 || error?.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

const downloadFileBuffer = async (fileId) => {
  if (!fileId) return null;

  if (String(fileId).startsWith('local:')) {
    const relative = String(fileId).replace(/^local:/, '');
    const localPath = path.join(__dirname, '..', 'uploads', relative);
    if (!fs.existsSync(localPath)) return null;
    return fs.readFileSync(localPath);
  }

  if (!isDriveEnabled()) {
    throw new Error(
      'Google Drive is not configured and the file is not available locally.'
    );
  }

  try {
    const drive = getDriveClient();
    const response = await drive.files.get(
      {
        fileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      { responseType: 'arraybuffer' }
    );
    return Buffer.from(response.data);
  } catch (error) {
    if (error?.code === 404 || error?.response?.status === 404) {
      return null;
    }
    const message = error?.message || 'Failed to download from Google Drive';
    throw new Error(message);
  }
};

/**
 * Stream a Drive (or local) file into an Express response.
 */
const streamFileToResponse = async (fileId, res, { fileName, mimeType, disposition = 'inline' } = {}) => {
  if (!fileId) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }

  if (String(fileId).startsWith('local:')) {
    const relative = String(fileId).replace(/^local:/, '');
    const localPath = path.join(__dirname, '..', 'uploads', relative);
    if (!fs.existsSync(localPath)) {
      return res.status(404).json({ success: false, message: 'File not found on server' });
    }
    if (mimeType) res.setHeader('Content-Type', mimeType);
    if (fileName) {
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${fileName}"`
      );
    }
    return fs.createReadStream(localPath).pipe(res);
  }

  if (!isDriveEnabled()) {
    return res.status(503).json({
      success: false,
      message: 'Google Drive is not configured on this server',
    });
  }

  try {
    const meta = await getFileMetadata(fileId);
    if (!meta) {
      return res.status(404).json({
        success: false,
        message: 'File not found in Google Drive',
      });
    }

    const drive = getDriveClient();
    const response = await drive.files.get(
      {
        fileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      { responseType: 'stream' }
    );

    res.setHeader('Content-Type', mimeType || meta.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${fileName || meta.name || 'file'}"`
    );
    if (meta.size) res.setHeader('Content-Length', meta.size);

    return new Promise((resolve, reject) => {
      response.data
        .on('error', (err) => {
          console.error('[Storage] stream error:', err.message);
          if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Failed to stream file' });
          }
          reject(err);
        })
        .on('end', resolve)
        .pipe(res);
    });
  } catch (error) {
    console.error('[Storage] stream failed:', error.message);
    if (!res.headersSent) {
      const status =
        error?.code === 404 || error?.response?.status === 404 ? 404 : 500;
      return res.status(status).json({
        success: false,
        message:
          status === 404
            ? 'File not found in Google Drive'
            : error.message || 'Failed to stream file',
      });
    }
    return undefined;
  }
};

const deleteFile = async (fileId) => {
  if (!fileId) return false;

  if (String(fileId).startsWith('local:')) {
    const relative = String(fileId).replace(/^local:/, '');
    const localPath = path.join(__dirname, '..', 'uploads', relative);
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
      return true;
    }
    return false;
  }

  if (!isDriveEnabled()) return false;

  try {
    const drive = getDriveClient();
    await drive.files.delete({ fileId, supportsAllDrives: true });
    return true;
  } catch (error) {
    if (error?.code === 404 || error?.response?.status === 404) return false;
    console.error('[Storage] delete failed:', error.message);
    throw error;
  }
};

module.exports = {
  ensureLocalDirs,
  isDriveEnabled,
  uploadFile,
  getFileMetadata,
  downloadFileBuffer,
  streamFileToResponse,
  deleteFile,
};

const { google } = require('googleapis');

const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive',
];

const getOAuthCredentials = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    'http://localhost:5000/api/auth/google/callback';

  return { clientId, clientSecret, redirectUri };
};

const isDriveConfigured = () => {
  const { clientId, clientSecret } = getOAuthCredentials();
  return Boolean(
    clientId &&
      clientSecret &&
      process.env.GOOGLE_REFRESH_TOKEN &&
      process.env.GOOGLE_DRIVE_FOLDER_ID
  );
};

/**
 * Create an OAuth2 client. When refresh token is present, set it so
 * googleapis can refresh expired access tokens automatically.
 */
const createOAuth2Client = () => {
  const { clientId, clientSecret, redirectUri } = getOAuthCredentials();
  if (!clientId || !clientSecret) {
    throw new Error(
      'Google Drive OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
    );
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    redirectUri
  );

  if (process.env.GOOGLE_REFRESH_TOKEN) {
    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });
  }

  return oauth2Client;
};

const getAuthUrl = (state = 'astrayu-drive-setup') => {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
    state,
  });
};

const exchangeCodeForTokens = async (code) => {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  return tokens;
};

const getDriveClient = () => {
  if (!isDriveConfigured()) {
    throw new Error(
      'Google Drive is not fully configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, and GOOGLE_DRIVE_FOLDER_ID.'
    );
  }
  const auth = createOAuth2Client();
  return google.drive({ version: 'v3', auth });
};

const getFolderId = () => process.env.GOOGLE_DRIVE_FOLDER_ID || '';

module.exports = {
  SCOPES,
  getOAuthCredentials,
  isDriveConfigured,
  createOAuth2Client,
  getAuthUrl,
  exchangeCodeForTokens,
  getDriveClient,
  getFolderId,
};

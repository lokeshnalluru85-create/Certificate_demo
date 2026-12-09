const jwt = require('jsonwebtoken');
const {
  getAuthUrl,
  exchangeCodeForTokens,
  getOAuthCredentials,
  isDriveConfigured,
} = require('../config/googleDrive');

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
      });
    }

    const adminUser = process.env.ADMIN_USERNAME || 'admin';
    const adminPass = process.env.ADMIN_PASSWORD || 'AstrayuAdmin@2026';

    if (username !== adminUser || password !== adminPass) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'JWT_SECRET is not configured on the server',
      });
    }

    const token = jwt.sign({ username }, process.env.JWT_SECRET, {
      expiresIn: '12h',
    });

    return res.json({
      success: true,
      token,
      admin: { username },
    });
  } catch (error) {
    console.error('[Auth] login error:', error);
    return res.status(500).json({ success: false, message: 'Login failed' });
  }
};

const me = (req, res) => {
  return res.json({ success: true, admin: req.admin });
};

/**
 * Start Google OAuth consent (offline) to obtain a refresh token for Drive.
 * Visit: GET /api/auth/google
 */
const googleAuthStart = (req, res) => {
  try {
    const { clientId, clientSecret } = getOAuthCredentials();
    if (!clientId || !clientSecret) {
      return res.status(503).send(
        'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env first.'
      );
    }
    const url = getAuthUrl('astrayu-drive-setup');
    return res.redirect(url);
  } catch (error) {
    console.error('[Auth] google start error:', error);
    return res.status(500).send(error.message || 'Failed to start Google OAuth');
  }
};

/**
 * OAuth callback — displays refresh token so it can be copied into .env.
 * Never expose this page publicly in production without admin protection.
 */
const googleAuthCallback = async (req, res) => {
  try {
    const { code, error } = req.query;
    if (error) {
      return res.status(400).send(`Google OAuth error: ${error}`);
    }
    if (!code) {
      return res.status(400).send('Missing authorization code');
    }

    const tokens = await exchangeCodeForTokens(code);
    const refreshToken = tokens.refresh_token;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html>
<html><head><title>Astrayu Google Drive Setup</title>
<style>
  body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 16px;color:#0f1c2e}
  code,textarea{display:block;width:100%;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;font-size:13px}
  textarea{min-height:90px}
  .ok{color:#047857;font-weight:700}
  .warn{color:#b45309}
</style></head><body>
  <h1>Google Drive OAuth complete</h1>
  ${
    refreshToken
      ? `<p class="ok">Copy this refresh token into backend/.env as GOOGLE_REFRESH_TOKEN:</p>
         <textarea readonly>${refreshToken}</textarea>`
      : `<p class="warn">No refresh_token was returned. Revoke prior access for this app at
         <a href="https://myaccount.google.com/permissions">Google Account permissions</a>,
         ensure access_type=offline and prompt=consent, then try again.</p>`
  }
  <p>Also set <code>GOOGLE_DRIVE_FOLDER_ID</code> to your "Astrayu Certificates" folder ID, then restart the API.</p>
  <p>Drive configured status after restart: depends on all four Drive env vars.</p>
</body></html>`);
  } catch (err) {
    console.error('[Auth] google callback error:', err);
    return res.status(500).send(err.message || 'Failed to exchange OAuth code');
  }
};

const driveStatus = (_req, res) => {
  const { clientId, redirectUri } = getOAuthCredentials();
  return res.json({
    success: true,
    driveEnabled: isDriveConfigured(),
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(process.env.GOOGLE_CLIENT_SECRET),
    hasRefreshToken: Boolean(process.env.GOOGLE_REFRESH_TOKEN),
    hasFolderId: Boolean(process.env.GOOGLE_DRIVE_FOLDER_ID),
    redirectUri,
  });
};

module.exports = {
  login,
  me,
  googleAuthStart,
  googleAuthCallback,
  driveStatus,
};

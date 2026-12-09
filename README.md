# Astrayu Certificate Generator

Full-stack MERN app for generating **Astrayu SAMPLE / DEMO** certificates with QR verification, PDF download, admin auth, MongoDB Atlas persistence, and **Google Drive API** storage.

> This is a **demo** product. Certificates are clearly marked SAMPLE / DEMO and are **not** affiliated with NPTEL or any official academic body.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React (Vite), React Router, Axios, Lucide React, CSS3 |
| Backend | Node.js, Express, Mongoose, JWT, Multer, Puppeteer, qrcode, googleapis |
| Database | MongoDB Atlas |
| Storage | Google Drive API v3 (falls back to local `uploads/` if Drive OAuth is incomplete) |

## Project structure

```text
CERTIFICATE DEMO/
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   └── googleDrive.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   │   └── storageService.js   # Drive upload/stream (+ local fallback)
│   ├── utils/
│   ├── uploads/                # local fallback only
│   ├── .env
│   ├── .env.example
│   └── server.js
├── frontend/
│   └── src/...
├── package.json
└── README.md
```

## Prerequisites

- Node.js 18+
- MongoDB Atlas cluster
- Google Cloud project with **Google Drive API** enabled
- OAuth 2.0 Client ID (Web application)
- Chrome/Chromium via Puppeteer (`npm` postinstall installs it)

## 1. Installation

```bash
cd "CERTIFICATE DEMO"
npm run install:all
```

Or:

```bash
cd backend && npm install
cd ../frontend && npm install
```

Backend Drive dependency:

```bash
cd backend
npm install googleapis
```

## 2. Environment configuration

### Backend (`backend/.env`)

```bash
cp backend/.env.example backend/.env
```

| Variable | Purpose |
|----------|---------|
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Admin JWT secret |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Admin login |
| `FRONTEND_URL` | Public frontend origin used inside **QR codes** |
| `BACKEND_URL` | Public API origin for photo/PDF streaming |
| `PORT` | API port (default `5000`) |
| `GOOGLE_CLIENT_ID` | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_REFRESH_TOKEN` | Long-lived refresh token |
| `GOOGLE_REDIRECT_URI` | Must match Google Cloud console (default `http://localhost:5000/api/auth/google/callback`) |
| `GOOGLE_DRIVE_FOLDER_ID` | Folder ID for **Astrayu Certificates** |

If Drive credentials are incomplete, the API stores files under `backend/uploads/` and reports `driveEnabled: false`. That is a development fallback — configure Drive for production.

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000
```

On Vercel, set `VITE_API_URL` to your Render backend URL.

## 3. Google Drive OAuth setup

### A. Enable the API

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create/select a project.
3. Enable **Google Drive API**.
4. Configure **OAuth consent screen** (External is fine for demos).
5. Add your Google account as a **Test user** while the app is in Testing mode.
6. Create credentials → **OAuth client ID** → Application type **Web application**.
7. Authorized redirect URI:
   - Local: `http://localhost:5000/api/auth/google/callback`
   - Production: `https://YOUR-API.onrender.com/api/auth/google/callback`
8. Copy Client ID and Client Secret into `.env`.

### B. Obtain a refresh token

1. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `backend/.env`.
2. Start the backend.
3. Open: [http://localhost:5000/api/auth/google](http://localhost:5000/api/auth/google)
4. Sign in and grant Drive access.
5. The callback page shows `GOOGLE_REFRESH_TOKEN` — paste it into `.env`.
6. Restart the backend.

If no refresh token appears:

- Revoke the app at [Google Account permissions](https://myaccount.google.com/permissions)
- Ensure the auth URL uses `access_type=offline` and `prompt=consent` (already implemented)
- Try again

### C. Testing-mode refresh-token limits

While the OAuth app is in **Testing**:

- Refresh tokens for test users can expire after **7 days**
- Only listed test users can authorize
- For production, publish the app (or use Internal for Workspace) and regenerate a long-lived refresh token

### D. Get `GOOGLE_DRIVE_FOLDER_ID`

1. In Google Drive, create a folder named **Astrayu Certificates**.
2. Open the folder.
3. The URL looks like:  
   `https://drive.google.com/drive/folders/XXXXXXXXXXXX`
4. Copy `XXXXXXXXXXXX` into `GOOGLE_DRIVE_FOLDER_ID`.

Keep the folder private. The backend streams files using OAuth — the frontend never talks to Drive directly.

## 4. MongoDB Atlas setup

1. Create a cluster + database user.
2. Network access for your IP (or `0.0.0.0/0` for demos).
3. Set `MONGO_URI` (prefer a DB name such as `/astrayu_certificates`).

Certificate documents store Drive file IDs (`photoDriveFileId`, `pdfDriveFileId`) plus filename, MIME type, size, and upload timestamp metadata.

## 5. Run locally

```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```

- App: http://localhost:5173  
- Health: http://localhost:5000/api/health  
- Drive status: http://localhost:5000/api/auth/drive-status  

Default admin (unless changed): `admin` / `AstrayuAdmin@2026`

## 6. QR verification (unchanged public flow)

QR encodes **only** the Astrayu app URL:

`{FRONTEND_URL}/verify/{certificateId}`

Example: `https://yourdomain.com/verify/AST-2026-0001`

Never encode a Google Drive URL. Never use localhost in production QR codes — set `FRONTEND_URL` to your Vercel domain.

Flow:

1. Scan QR → phone shows Astrayu URL  
2. Landing page → blue **Course Certificate** button  
3. Viewer calls `GET /api/certificates/:id/verify`  
4. Valid → **VALID ASTRAYU DEMO CERTIFICATE** + landscape preview  
5. PDF download streams from Drive through `GET /api/certificates/:id/pdf`  
6. Invalid ID → **CERTIFICATE NOT FOUND**

## 7. API routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | No | Admin login |
| GET | `/api/auth/me` | JWT | Current admin |
| GET | `/api/auth/google` | No | Start Drive OAuth (setup) |
| GET | `/api/auth/google/callback` | No | OAuth callback / refresh token helper |
| GET | `/api/auth/drive-status` | No | Drive configuration status |
| POST | `/api/certificates/generate` | JWT | Generate + upload photo/PDF |
| GET | `/api/certificates/:id` | No | Certificate metadata |
| GET | `/api/certificates/:id/verify` | No | MongoDB verification |
| GET | `/api/certificates/:id/pdf` | No | Stream PDF (Drive via backend) |
| GET | `/api/certificates/:id/photo` | No | Stream photo (Drive via backend) |
| GET | `/api/certificates/:id/preview` | No | HTML certificate preview |
| GET | `/api/health` | No | Health + `driveEnabled` |

## 8. Deployment

### Frontend → Vercel

- Root: `frontend`
- Build: `npm run build`
- Output: `dist`
- Env: `VITE_API_URL=https://YOUR-BACKEND.onrender.com`

### Backend → Render

- Root: `backend`
- Build: `npm install`
- Start: `npm start`
- Set all backend env vars, including production:
  - `FRONTEND_URL=https://your-app.vercel.app`
  - `BACKEND_URL=https://YOUR-BACKEND.onrender.com`
  - `GOOGLE_REDIRECT_URI=https://YOUR-BACKEND.onrender.com/api/auth/google/callback`

Add the production redirect URI in Google Cloud Console as well.

### Storage / DB

- MongoDB Atlas for certificate records
- Google Drive folder **Astrayu Certificates** for photos + PDFs

## 9. Security notes

- OAuth client secret + refresh token stay on the backend only
- Frontend never receives Drive tokens or private Drive URLs
- Public pages use Astrayu API routes; the API uses Drive file IDs from MongoDB
- Certificate validity is always checked in MongoDB first

## 10. Testing checklist

1. `GET /api/auth/drive-status` → all flags true when configured  
2. Generate certificate with photo  
3. Confirm Drive folder receives photo + PDF  
4. Confirm MongoDB has `photoDriveFileId` / `pdfDriveFileId`  
5. Preview certificate in admin  
6. Download PDF  
7. Open `/verify/AST-...` → Course Certificate → viewer  
8. Invalid ID → CERTIFICATE NOT FOUND  
9. Delete a Drive file manually → PDF/photo endpoint returns missing-file error  

**Do not claim Drive is connected until credentials are set and an upload succeeds.** Until then, local fallback storage is used.

## License

ISC — demo project for Astrayu.

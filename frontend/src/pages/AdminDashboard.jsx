import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  Eye,
  ImagePlus,
  LogOut,
  Percent,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  generateCertificate,
  getPdfDownloadUrl,
} from '../services/api';

const AdminDashboard = () => {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  const [studentName, setStudentName] = useState('');
  const [percentage, setPercentage] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [lastCertificate, setLastCertificate] = useState(null);
  const [previewHtml, setPreviewHtml] = useState('');

  const hasResult = Boolean(lastCertificate);

  const validate = () => {
    const next = {};
    if (!studentName.trim()) next.studentName = 'Student name is required.';
    const pct = Number(percentage);
    if (percentage === '' || Number.isNaN(pct)) {
      next.percentage = 'Percentage is required.';
    } else if (pct < 0 || pct > 100) {
      next.percentage = 'Percentage must be between 0 and 100.';
    }
    if (!photoFile && !lastCertificate) {
      next.photo = 'Student photograph is required.';
    } else if (photoFile && !photoFile.type.startsWith('image/')) {
      next.photo = 'Photo must be an image file.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onPhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, photo: 'Photo must be an image file.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, photo: 'Photo must be 5MB or smaller.' }));
      return;
    }
    setPhotoFile(file);
    setErrors((prev) => ({ ...prev, photo: undefined }));
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
    setLastCertificate(null);
    setPreviewHtml('');
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview('');
    setLastCertificate(null);
    setPreviewHtml('');
  };

  const createCertificate = async () => {
    if (!validate()) return null;
    if (!photoFile) {
      setErrors((prev) => ({ ...prev, photo: 'Please upload a photograph to generate.' }));
      return null;
    }

    const formData = new FormData();
    formData.append('studentName', studentName.trim());
    formData.append('percentage', String(Number(percentage)));
    formData.append('photo', photoFile);

    const data = await generateCertificate(formData);
    setLastCertificate(data.certificate);
    setPreviewHtml(data.previewHtml || '');
    return data;
  };

  const handleView = async () => {
    setApiError('');
    setBusy(true);
    setBusyAction('view');
    try {
      const data = await createCertificate();
      if (!data) return;
      navigate(`/admin/preview/${data.certificate.certificateId}`, {
        state: {
          certificate: data.certificate,
          previewHtml: data.previewHtml,
        },
      });
    } catch (err) {
      setApiError(err.response?.data?.message || err.message || 'Generation failed');
    } finally {
      setBusy(false);
      setBusyAction('');
    }
  };

  const handleDownload = async () => {
    setApiError('');
    setBusy(true);
    setBusyAction('download');
    try {
      let cert = lastCertificate;
      if (!cert || photoFile) {
        const data = await createCertificate();
        if (!data) return;
        cert = data.certificate;
      }
      const url = getPdfDownloadUrl(cert.certificateId);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cert.certificateId}.pdf`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setApiError(err.response?.data?.message || err.message || 'Download failed');
    } finally {
      setBusy(false);
      setBusyAction('');
    }
  };

  const helperText = useMemo(() => {
    if (hasResult) {
      return `Last generated: ${lastCertificate.certificateId}`;
    }
    return 'Enter student details to generate a demo certificate.';
  }, [hasResult, lastCertificate]);

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="brand-row compact">
          <div className="brand-mark sm">A</div>
          <div>
            <strong>Astrayu</strong>
            <span className="topbar-sub">Certificate Generator</span>
          </div>
        </div>
        <div className="topbar-actions">
          <span className="admin-chip">{admin?.username || 'admin'}</span>
          <button type="button" className="btn btn-ghost" onClick={logout}>
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </header>

      <main className="admin-main">
        <section className="panel">
          <div className="panel-head">
            <h1>Admin Dashboard</h1>
            <p>{helperText}</p>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>
                <UserRound size={16} /> Student Name
              </span>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Priya Sharma"
                maxLength={120}
              />
              {errors.studentName && <em className="field-error">{errors.studentName}</em>}
            </label>

            <label className="field">
              <span>
                <Percent size={16} /> Percentage
              </span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                placeholder="0 – 100"
              />
              {errors.percentage && <em className="field-error">{errors.percentage}</em>}
            </label>

            <div className="field photo-field">
              <span>
                <ImagePlus size={16} /> Student Photograph
              </span>
              <div className="photo-uploader">
                {photoPreview ? (
                  <div className="photo-preview-wrap">
                    <img src={photoPreview} alt="Student preview" />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={clearPhoto}
                      aria-label="Remove photo"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <label className="upload-drop">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={onPhotoChange}
                      hidden
                    />
                    <ImagePlus size={28} />
                    <span>Click to upload photo</span>
                    <small>JPEG, PNG or WebP · max 5MB</small>
                  </label>
                )}
                {photoPreview && (
                  <label className="btn btn-secondary btn-sm replace-btn">
                    Replace photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={onPhotoChange}
                      hidden
                    />
                  </label>
                )}
              </div>
              {errors.photo && <em className="field-error">{errors.photo}</em>}
            </div>
          </div>

          {apiError && <div className="alert alert-error">{apiError}</div>}

          <div className="action-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleView}
              disabled={busy}
            >
              <Eye size={18} />
              {busy && busyAction === 'view' ? 'Generating…' : 'View Certificate'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDownload}
              disabled={busy}
            >
              <Download size={18} />
              {busy && busyAction === 'download' ? 'Preparing PDF…' : 'Download PDF'}
            </button>
          </div>

          {hasResult && (
            <div className="result-card">
              <div>
                <strong>{lastCertificate.certificateId}</strong>
                <p>
                  {lastCertificate.studentName} · {lastCertificate.percentage}% ·{' '}
                  {lastCertificate.verificationStatus === 'VALID'
                    ? 'VALID ASTRAYU DEMO CERTIFICATE'
                    : lastCertificate.verificationStatus}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() =>
                  navigate(`/admin/preview/${lastCertificate.certificateId}`, {
                    state: { certificate: lastCertificate, previewHtml },
                  })
                }
              >
                Open preview
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;

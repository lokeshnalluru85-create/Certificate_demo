import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Download, QrCode } from 'lucide-react';
import CertificateFrame from '../components/CertificateFrame';
import { getCertificate, getPdfDownloadUrl } from '../services/api';

const CertificatePreview = () => {
  const { id } = useParams();
  const location = useLocation();
  const [certificate, setCertificate] = useState(location.state?.certificate || null);
  const [previewHtml, setPreviewHtml] = useState(location.state?.previewHtml || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!location.state?.certificate);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (location.state?.certificate) return;
      setLoading(true);
      try {
        const data = await getCertificate(id);
        if (!cancelled) setCertificate(data.certificate);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load certificate');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, location.state]);

  if (loading) {
    return (
      <div className="page-center">
        <div className="spinner" />
      </div>
    );
  }

  if (error || !certificate) {
    return (
      <div className="page-center">
        <div className="alert alert-error">{error || 'CERTIFICATE NOT FOUND'}</div>
        <Link to="/admin" className="btn btn-primary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="preview-page">
      <header className="preview-toolbar">
        <Link to="/admin" className="btn btn-ghost">
          <ArrowLeft size={16} />
          Dashboard
        </Link>
        <div className="preview-meta">
          <strong>{certificate.certificateId}</strong>
          <span>{certificate.studentName}</span>
        </div>
        <div className="preview-actions">
          <a
            className="btn btn-secondary"
            href={certificate.verificationUrl}
            target="_blank"
            rel="noreferrer"
          >
            <QrCode size={16} />
            Open verify URL
          </a>
          <a
            className="btn btn-primary"
            href={getPdfDownloadUrl(certificate.certificateId)}
            target="_blank"
            rel="noreferrer"
          >
            <Download size={16} />
            Download PDF
          </a>
        </div>
      </header>

      <div className="preview-stage">
        <CertificateFrame
          certificateId={certificate.certificateId}
          html={previewHtml || undefined}
          title={`Certificate ${certificate.certificateId}`}
        />
      </div>
    </div>
  );
};

export default CertificatePreview;

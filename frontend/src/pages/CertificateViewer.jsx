import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import CertificateFrame from '../components/CertificateFrame';
import { verifyCertificate } from '../services/api';

const CertificateViewer = () => {
  const { certificateId } = useParams();
  const [state, setState] = useState({ loading: true, valid: false, certificate: null, message: '' });

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setState((s) => ({ ...s, loading: true }));
      try {
        const data = await verifyCertificate(certificateId);
        if (!cancelled) {
          setState({
            loading: false,
            valid: Boolean(data.valid),
            certificate: data.certificate,
            message: data.message || 'VALID ASTRAYU DEMO CERTIFICATE',
          });
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            loading: false,
            valid: false,
            certificate: null,
            message: err.response?.data?.message || 'CERTIFICATE NOT FOUND',
          });
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [certificateId]);

  if (state.loading) {
    return (
      <div className="viewer-page">
        <div className="page-center">
          <div className="spinner" />
          <p className="muted">Verifying certificate…</p>
        </div>
      </div>
    );
  }

  if (!state.valid || !state.certificate) {
    return (
      <div className="viewer-page">
        <div className="page-center">
          <div className="status-card invalid">
            <ShieldX size={36} />
            <h1>CERTIFICATE NOT FOUND</h1>
            <p>
              No registered Astrayu demo certificate matches{' '}
              <strong>{certificateId}</strong>.
            </p>
            <Link to={`/verify/${certificateId}`} className="btn btn-secondary">
              Back
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="viewer-page">
      <div className="viewer-cert-wrap">
        <div className="viewer-cert-scroll">
          <CertificateFrame
            certificateId={state.certificate.certificateId}
            title={`Verified ${state.certificate.certificateId}`}
          />
        </div>
      </div>
    </div>
  );
};

export default CertificateViewer;

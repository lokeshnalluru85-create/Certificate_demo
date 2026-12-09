import { useNavigate, useParams } from 'react-router-dom';

/**
 * Minimal mobile landing page shown after QR scan.
 * Grey background + centered blue "Course Certificate" button.
 */
const VerificationLanding = () => {
  const { certificateId } = useParams();
  const navigate = useNavigate();

  const openCertificate = () => {
    navigate(`/verify/${certificateId}/certificate`);
  };

  return (
    <div className="verify-landing">
      <button type="button" className="course-cert-btn" onClick={openCertificate}>
        Course Certificate
      </button>
    </div>
  );
};

export default VerificationLanding;

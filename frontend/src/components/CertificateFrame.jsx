import { useEffect, useRef, useState } from 'react';
import { getPreviewUrl } from '../services/api';

/** Must match the supplied 3:2 Astrayu certificate background. */
const CERT_W = 1536;
const CERT_H = 1024;

/**
 * Renders the shared landscape certificate HTML in an iframe,
 * scaled proportionally (never stretched) for desktop and mobile.
 */
const CertificateFrame = ({ certificateId, html, title = 'Certificate' }) => {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;

    const update = () => {
      const width = el.clientWidth || CERT_W;
      setScale(Math.max(0.2, Math.min(1, width / CERT_W)));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('orientationchange', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const src = html
    ? undefined
    : certificateId
      ? getPreviewUrl(certificateId)
      : undefined;

  return (
    <div className="cert-frame-outer" ref={wrapRef}>
      <div
        className="cert-frame-scaler"
        style={{
          width: CERT_W * scale,
          height: CERT_H * scale,
          margin: '0 auto',
        }}
      >
        <iframe
          title={title}
          className="cert-frame-iframe"
          style={{
            width: CERT_W,
            height: CERT_H,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
          src={src}
          srcDoc={html}
          sandbox="allow-same-origin allow-scripts"
        />
      </div>
    </div>
  );
};

export default CertificateFrame;

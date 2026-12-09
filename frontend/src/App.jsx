import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import CertificatePreview from './pages/CertificatePreview';
import VerificationLanding from './pages/VerificationLanding';
import CertificateViewer from './pages/CertificateViewer';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/preview/:id"
            element={
              <ProtectedRoute>
                <CertificatePreview />
              </ProtectedRoute>
            }
          />
          <Route path="/verify/:certificateId" element={<VerificationLanding />} />
          <Route
            path="/verify/:certificateId/certificate"
            element={<CertificateViewer />}
          />
          <Route path="*" element={<Navigate to="/admin/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

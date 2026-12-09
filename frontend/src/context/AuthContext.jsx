import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchMe, loginAdmin } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(() => {
    try {
      const raw = localStorage.getItem('astrayu_admin');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('astrayu_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('astrayu_token')));

  useEffect(() => {
    let cancelled = false;
    const validate = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await fetchMe();
        if (!cancelled) {
          setAdmin(data.admin);
          localStorage.setItem('astrayu_admin', JSON.stringify(data.admin));
        }
      } catch {
        if (!cancelled) {
          setAdmin(null);
          setToken(null);
          localStorage.removeItem('astrayu_token');
          localStorage.removeItem('astrayu_admin');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    validate();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = async (username, password) => {
    const data = await loginAdmin(username, password);
    localStorage.setItem('astrayu_token', data.token);
    localStorage.setItem('astrayu_admin', JSON.stringify(data.admin));
    setToken(data.token);
    setAdmin(data.admin);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('astrayu_token');
    localStorage.removeItem('astrayu_admin');
    setToken(null);
    setAdmin(null);
  };

  const value = useMemo(
    () => ({
      admin,
      token,
      loading,
      isAuthenticated: Boolean(token && admin),
      login,
      logout,
    }),
    [admin, token, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

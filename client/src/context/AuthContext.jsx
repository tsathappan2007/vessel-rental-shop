import React, { createContext, useContext, useState, useEffect } from 'react';
import { verifyAdminToken, logoutAdmin } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Clean up any legacy localStorage token if present
    localStorage.removeItem('admin_token');

    verifyAdminToken()
      .then(() => setIsAdmin(true))
      .catch(() => setIsAdmin(false))
      .finally(() => setLoading(false));
  }, []);

  const login = () => {
    setIsAdmin(true);
  };

  const logout = async () => {
    try {
      await logoutAdmin();
    } catch {
      // Clear local state regardless of network failure
    }
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ isAdmin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

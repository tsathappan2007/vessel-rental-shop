import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
  verifyAdminToken,
  logoutAdmin,
  getAdminAlerts,
  markAllBookingsSeen,
} from '../services/api';

const AuthContext = createContext(null);

const EMPTY_ALERTS = {
  unseenCount: 0,
  pendingUpiCount: 0,
  telegramConfigured: false,
  latestUnseen: [],
};

export function AuthProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState(EMPTY_ALERTS);
  const prevUnseenRef = useRef(null);

  useEffect(() => {
    localStorage.removeItem('admin_token');

    verifyAdminToken()
      .then(() => setIsAdmin(true))
      .catch(() => setIsAdmin(false))
      .finally(() => setLoading(false));
  }, []);

  const refreshAlerts = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await getAdminAlerts();
      const data = res.data?.data;
      if (data) {
        if (prevUnseenRef.current !== null && data.unseenCount > prevUnseenRef.current) {
          const newest = data.latestUnseen?.[0];
          toast.info(
            newest
              ? `🔔 New booking ${newest.bookingNumber} from ${newest.customerName}!`
              : '🔔 New customer booking received!',
            { autoClose: 5000 }
          );
        }
        prevUnseenRef.current = data.unseenCount;
        setAlerts(data);
      }
    } catch {
      // Silent fallback on background polling
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      prevUnseenRef.current = null;
      setAlerts(EMPTY_ALERTS);
      return;
    }

    refreshAlerts();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshAlerts();
      }
    }, 25000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshAlerts();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAdmin, refreshAlerts]);

  const markAllRead = useCallback(async () => {
    try {
      await markAllBookingsSeen();
      prevUnseenRef.current = 0;
      setAlerts((prev) => ({ ...prev, unseenCount: 0, latestUnseen: [] }));
    } catch {
      toast.error('Failed to mark bookings as read');
    }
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
    setAlerts(EMPTY_ALERTS);
  };

  return (
    <AuthContext.Provider
      value={{ isAdmin, loading, login, logout, alerts, refreshAlerts, markAllRead }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

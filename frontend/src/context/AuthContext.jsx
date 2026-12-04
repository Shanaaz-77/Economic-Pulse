import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AuthService from '../services/authService';
import { setMemoryCsrfToken } from '../services/httpClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState('guest');
  const [sessionExpiresAt, setSessionExpiresAt] = useState(null);
  const [loading, setLoading] = useState(true);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalView, setAuthModalView] = useState('login'); // 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password' | 'account'
  const [authModalToken, setAuthModalToken] = useState('');
  const [authBannerMessage, setAuthBannerMessage] = useState('');
  const [logoutCounter, setLogoutCounter] = useState(0);

  const applySessionPayload = useCallback((payload) => {
    if (payload && payload.authenticated && payload.user) {
      setUser(payload.user);
      setRole(payload.role || 'registered_user');
      setSessionExpiresAt(payload.session_expires_at || null);
      if (payload.csrf_token) {
        setMemoryCsrfToken(payload.csrf_token);
      }
    } else {
      setUser(null);
      setRole('guest');
      setSessionExpiresAt(null);
      setMemoryCsrfToken(null);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await AuthService.getSession();
      applySessionPayload(data);
      return data;
    } catch {
      applySessionPayload(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applySessionPayload]);

  // Restore session on app mount & inspect verification/reset URL parameters
  useEffect(() => {
    refreshSession();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const authAction = params.get('auth');
      const token = params.get('token') || '';
      if (authAction === 'verify-email' || authAction === 'reset-password') {
        setAuthModalView(authAction);
        setAuthModalToken(token);
        setAuthModalOpen(true);

        // Clean query parameters from browser URL so tokens are not left exposed in history/address bar
        params.delete('auth');
        params.delete('token');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
  }, [refreshSession]);

  const openAuthModal = useCallback((view = 'login', { token = '', message = '' } = {}) => {
    setAuthModalView(view);
    setAuthModalToken(token);
    setAuthBannerMessage(message);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthBannerMessage('');
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await AuthService.login({ email, password });
      applySessionPayload(data);
      return data;
    },
    [applySessionPayload]
  );

  const logout = useCallback(async () => {
    try {
      await AuthService.logout();
    } finally {
      applySessionPayload(null);
      setAuthModalOpen(false);
      setAuthBannerMessage('');
      setLogoutCounter((prev) => prev + 1);
    }
  }, [applySessionPayload]);

  const logoutAll = useCallback(async () => {
    try {
      await AuthService.logoutAll();
    } finally {
      applySessionPayload(null);
      setAuthModalOpen(false);
      setAuthBannerMessage('');
      setLogoutCounter((prev) => prev + 1);
    }
  }, [applySessionPayload]);

  const isAuthenticated = Boolean(user);
  const isAdmin = Boolean(user?.roles?.includes('admin'));

  const hasPermission = useCallback(
    (perm) => {
      if (!user || !Array.isArray(user.permissions)) return false;
      return user.permissions.includes(perm);
    },
    [user]
  );

  const value = {
    user,
    role,
    sessionExpiresAt,
    loading,
    isAuthenticated,
    isAdmin,
    hasPermission,
    refreshSession,
    login,
    logout,
    logoutAll,
    logoutCounter,
    authModalOpen,
    authModalView,
    authModalToken,
    authBannerMessage,
    setAuthModalView,
    openAuthModal,
    closeAuthModal,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

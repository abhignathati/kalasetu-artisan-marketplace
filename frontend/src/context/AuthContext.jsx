import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  loginUser,
  registerUser,
  logoutUser,
  getMe,
  refreshToken,
  setAuthToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Silent session restore on app load
  const initAuth = useCallback(async () => {
    try {
      // 1. Try silent token refresh using HttpOnly cookie
      const refreshRes = await refreshToken();
      if (refreshRes?.access_token) {
        setAuthToken(refreshRes.access_token);
        // 2. Fetch full user profile
        const meRes = await getMe();
        setUser(meRes.user);
      }
    } catch (err) {
      // Session not active or expired - stay unauthenticated cleanly
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const login = async (email, password) => {
    const res = await loginUser({ email, password });
    if (res?.access_token) {
      setAuthToken(res.access_token);
      setUser(res.user);
    }
    return res;
  };

  const register = async (formData) => {
    const res = await registerUser(formData);
    if (res?.access_token) {
      setAuthToken(res.access_token);
      setUser(res.user);
    }
    return res;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch (err) {
      // Ignore network errors on logout
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  };

  const updateUser = (updatedUser) => {
    setUser((prev) => ({ ...prev, ...updatedUser }));
  };

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated: Boolean(user),
    loading,
    login,
    register,
    logout,
    updateUser,
    refreshUser: initAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

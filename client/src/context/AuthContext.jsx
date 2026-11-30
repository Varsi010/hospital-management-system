import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

/**
 * Holds the signed-in user (profile, role, permissions). Also signs the user
 * out automatically after the configured period of inactivity.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState(null);
  const [idleMinutes, setIdleMinutes] = useState(30);
  const lastActivity = useRef(Date.now());

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      if (res.data.session?.idleMinutes) setIdleMinutes(res.data.session.idleMinutes);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Any 401 from the API (expired/revoked session) signs the UI out.
  useEffect(() => {
    setUnauthorizedHandler((err) => {
      setUser((current) => {
        if (current) setSessionMessage(err.message || 'Your session has expired. Please sign in again.');
        return null;
      });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const logout = useCallback(async (message) => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignore network errors on logout */
    }
    setUser(null);
    setSessionMessage(typeof message === 'string' ? message : null);
  }, []);

  // Client-side inactivity timer (the server enforces the same rule).
  useEffect(() => {
    if (!user) return undefined;
    const mark = () => {
      lastActivity.current = Date.now();
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActivity.current > idleMinutes * 60000) {
        logout('You were signed out after a period of inactivity.');
      }
    }, 30000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, mark));
      clearInterval(timer);
    };
  }, [user, idleMinutes, logout]);

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    lastActivity.current = Date.now();
    setUser(res.data.user);
    if (res.data.session?.idleMinutes) setIdleMinutes(res.data.session.idleMinutes);
    setSessionMessage(null);
    return res.data.user;
  }, []);

  const can = useCallback((permission) => Boolean(user?.permissions?.includes(permission)), [user]);
  const canAny = useCallback((...permissions) => permissions.flat().some((p) => user?.permissions?.includes(p)), [user]);

  const value = useMemo(
    () => ({ user, loading, sessionMessage, login, logout, refresh, setUser, can, canAny }),
    [user, loading, sessionMessage, login, logout, refresh, can, canAny]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

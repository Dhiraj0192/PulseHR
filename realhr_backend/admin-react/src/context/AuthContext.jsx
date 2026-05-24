import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getStoredToken());
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      if (!token) {
        if (mounted) setReady(true);
        return;
      }
      try {
        const me = await api('/employees/me', { token });
        if (!mounted) return;
        setUser((previous) => {
          const profile = me.data || {};
          if (!profile.role && previous?.role) {
            return { ...previous, ...profile, role: previous.role };
          }
          return profile;
        });
      } catch (_error) {
        if (!mounted) return;
        setToken(null);
        setStoredToken(null);
      } finally {
        if (mounted) setReady(true);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [token]);

  async function login(email, password) {
    const res = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    const accessToken = res.data?.accessToken;
    const authUser = res.data?.user;
    setStoredToken(accessToken);
    setToken(accessToken);
    setUser(authUser || null);
  }

  function logout() {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({
      token,
      user,
      ready,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
    }),
    [token, user, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

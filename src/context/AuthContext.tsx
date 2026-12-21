import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, clearSession, getToken, setSession, storedUser } from '../api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, role: 'buyer' | 'seller') => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() => storedUser<User>());
  const [loading, setLoading] = useState<boolean>(() => !!getToken());

  const setUser = useCallback((u: User | null) => {
    setUserState(u);
    if (u) {
      try { localStorage.setItem('smartbook_user', JSON.stringify(u)); } catch { /* ignore */ }
    }
  }, []);

  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api<{ user: User }>('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => { clearSession(); setUserState(null); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST', body: { email, password }, auth: false,
    });
    setSession(data.token, data.user);
    setUserState(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, role: 'buyer' | 'seller') => {
    const data = await api<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST', body: { name, email, password, role }, auth: false,
    });
    setSession(data.token, data.user);
    setUserState(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUserState(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const data = await api<{ user: User }>('/api/auth/me');
    setUser(data.user);
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

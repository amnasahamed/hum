import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('hum_token');
    if (!token) {
      setUser(false);
      setLoading(false);
      return;
    }
    api.getMe()
      .then(u => setUser(u))
      .catch(() => {
        localStorage.removeItem('hum_token');
        setUser(false);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login(email, password);
    localStorage.setItem('hum_token', data.token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async (displayName, email, password) => {
    const data = await api.register(displayName, email, password);
    localStorage.setItem('hum_token', data.token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('hum_token');
    setUser(false);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

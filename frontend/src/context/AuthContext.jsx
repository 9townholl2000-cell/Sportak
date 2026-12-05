import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState([]);

  const loadFavorites = useCallback(async () => {
    try { setFavorites(await api('/me/favorites')); } catch { setFavorites([]); }
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setUser(null); setReady(true); return; }
    try {
      setUser(await api('/auth/me'));
      loadFavorites();
    } catch {
      tokenStore.set(null);
      setUser(null);
    } finally {
      setReady(true);
    }
  }, [loadFavorites]);

  useEffect(() => { refresh(); }, [refresh]);

  const applySession = ({ token, user }) => {
    tokenStore.set(token);
    setUser(user);
    loadFavorites();
    return user;
  };

  const login = async (email, password) => applySession(await api('/auth/login', { method: 'POST', body: { email, password } }));
  const register = async (form) => applySession(await api('/auth/register', { method: 'POST', body: form }));
  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* сессия уже недействительна */ }
    tokenStore.set(null);
    setUser(null);
    setFavorites([]);
  };

  const toggleFavorite = async (productId) => {
    const { added } = await api(`/me/favorites/${productId}`, { method: 'POST' });
    setFavorites((f) => (added ? [productId, ...f] : f.filter((id) => id !== productId)));
    return added;
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, refresh, setUser, favorites, toggleFavorite }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

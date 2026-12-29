import { createContext, use, useEffect, useState } from 'react';
import { api, token } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => use(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(token.get()));
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const ended = (event) => {
      setUser(null);
      setNotice(event.detail || 'Please log in again.');
    };
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, []);

  useEffect(() => {
    if (!token.get()) return;
    api.get('/auth/me')
      .then(setUser, (error) => { if (error.status !== 401) setNotice(error.message); })
      .finally(() => setChecking(false));
  }, []);

  async function login(email, password) {
    token.clear();
    const result = await api.post('/auth/login', { email, password });
    token.set(result.token);
    setNotice('');
    setUser(result.user);
  }

  function logout() {
    token.clear();
    setNotice('');
    setUser(null);
  }

  return <AuthContext value={{ user, setUser, checking, notice, login, logout }}>{children}</AuthContext>;
}

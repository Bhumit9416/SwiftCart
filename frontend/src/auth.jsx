import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setRefreshToken, setToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setReady(true);
      return;
    }

    api
      .me()
      .then(setUser)
      .catch(() => {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          setUser({ id: payload.sub, email: payload.email, role: payload.role });
        } catch {
          setToken(null);
          setRefreshToken(null);
        }
      })
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      async login(email, password) {
        const result = await api.login({ email, password });
        setToken(result.token || result.accessToken);
        setRefreshToken(result.refreshToken);
        setUser(result.user);
        return result.user;
      },
      async register(fullName, email, password) {
        const result = await api.register({ fullName, email, password });
        setToken(result.token || result.accessToken);
        setRefreshToken(result.refreshToken);
        setUser(result.user);
        return result.user;
      },
      logout() {
        setToken(null);
        setRefreshToken(null);
        setUser(null);
      },
    }),
    [user, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

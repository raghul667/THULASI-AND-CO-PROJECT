import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authAPI,
  clearAuthToken,
  getStoredToken,
  storeAuthToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await authAPI.getMe();
      setUser(response.data?.user || null);
    } catch {
      clearAuthToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const loginAdmin = useCallback(async (credentials) => {
    const response = await authAPI.adminLogin(credentials);
    const { token, user: loggedInUser } = response.data;
    storeAuthToken(token, true);
    setUser(loggedInUser);
    return response;
  }, []);

  const loginCustomer = useCallback(async ({ identifier, password, rememberMe = true }) => {
    const response = await authAPI.customerLogin({ identifier, password, rememberMe });
    const { token, user: loggedInUser } = response.data;
    storeAuthToken(token, Boolean(rememberMe));
    setUser(loggedInUser);
    return response;
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await authAPI.login(credentials);
    const { token, user: loggedInUser } = response.data;
    storeAuthToken(token, credentials.rememberMe !== false);
    setUser(loggedInUser);
    return response;
  }, []);

  const registerCustomer = useCallback(async (payload) => {
    return authAPI.register(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authAPI.logout();
    } catch {
      // Ignore network errors on stateless logout
    } finally {
      clearAuthToken();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isCustomer: user?.role === 'customer',
        loginAdmin,
        loginCustomer,
        login,
        register: registerCustomer,
        logout,
        refreshUser: hydrateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

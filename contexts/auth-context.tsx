import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  loginWithGoogleIdToken as apiLoginWithGoogleIdToken,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  setAuthToken,
  type AuthUser,
} from '@/services/backend';
import { firebaseAuth } from '@/services/firebase';

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogleIdToken: (idToken: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (authUser) => {
      if (!authUser) {
        setUser(null);
        setToken(null);
        setAuthToken(null);
        setIsLoading(false);
        return;
      }

      const idToken = await authUser.getIdToken();
      setUser({
        id: authUser.uid,
        email: authUser.email ?? '',
        name: authUser.displayName ?? undefined,
      });
      setToken(idToken);
      setAuthToken(idToken);
      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const result = await apiLogin(email, password);
      setUser(result.user);
      setToken(result.token);
      setAuthToken(result.token);
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogleIdToken = async (idToken: string) => {
    setIsLoading(true);
    try {
      const result = await apiLoginWithGoogleIdToken(idToken);
      setUser(result.user);
      setToken(result.token);
      setAuthToken(result.token);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    setIsLoading(true);
    try {
      const result = await apiRegister(name, email, password);
      setUser(result.user);
      setToken(result.token);
      setAuthToken(result.token);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await apiLogout();
      setUser(null);
      setToken(null);
      setAuthToken(null);
    } finally {
      setIsLoading(false);
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: !!user,
      isLoading,
      login,
      loginWithGoogleIdToken,
      register,
      logout,
    }),
    [user, token, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

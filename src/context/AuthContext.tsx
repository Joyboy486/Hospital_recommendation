import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserProfile } from '../types/healthcare';
import { apiClient } from '../services/api';

const REMEMBERED_EMAIL_KEY = 'careroute_remembered_email';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  rememberedEmail: string;
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signUp: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  updateUserProfile: (next: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readRememberedEmail(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Keep authentication token strictly in React memory (never localStorage/sessionStorage)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState<string>(() => readRememberedEmail());

  const signIn = useCallback(
    async (email: string, password: string, rememberMe: boolean) => {
      const response = await apiClient.login({ email, password });
      setUser(response.user);
      setToken(response.token);

      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim().toLowerCase());
          setRememberedEmail(email.trim().toLowerCase());
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
          setRememberedEmail('');
        }
      } catch {
        // Ignore storage restrictions
      }
    },
    [],
  );

  const signUp = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      confirmPassword: string,
    ) => {
      const response = await apiClient.register({
        fullName,
        email,
        password,
        confirmPassword,
      });
      setUser(response.user);
      setToken(response.token);
    },
    [],
  );

  const signOut = useCallback(async () => {
    const activeToken = token;
    setUser(null);
    setToken(null);
    if (activeToken) {
      try {
        await apiClient.logout(activeToken);
      } catch {
        // Session cleared locally regardless of network state
      }
    }
  }, [token]);

  const updateUserProfile = useCallback((next: UserProfile) => {
    setUser(next);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      rememberedEmail,
      signIn,
      signUp,
      signOut,
      updateUserProfile,
    }),
    [user, token, rememberedEmail, signIn, signUp, signOut, updateUserProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

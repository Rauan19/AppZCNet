import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getApiBase } from '../lib/api';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from '../lib/authStorage';
import { registerUnauthorizedHandler } from '../lib/authSession';

export type AuthUser = {
  clienteId: string;
  nome: string;
  /** Endereço vindo da operadora no login, quando existir nos dados do cliente. */
  endereco?: string | null;
};

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  /** false até restaurar sessão salva no aparelho (evita flash de login). */
  isReady: boolean;
  signIn: (accessToken: string, user: AuthUser) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function validateStoredToken(accessToken: string): Promise<boolean> {
  const base = getApiBase();
  if (!base) return false;
  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
    };
    if (/ngrok/i.test(base)) headers['ngrok-skip-browser-warning'] = '1';
    const res = await fetch(`${base}/cliente/perfil`, { headers });
    return res.ok;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    void clearAuthSession();
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(signOut);
  }, [signOut]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = await loadAuthSession();
      if (cancelled) return;
      if (session) {
        const valid = await validateStoredToken(session.accessToken);
        if (cancelled) return;
        if (valid) {
          setToken(session.accessToken);
          setUser(session.user);
        } else {
          await clearAuthSession();
        }
      }
      if (!cancelled) setIsReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback((accessToken: string, u: AuthUser) => {
    setToken(accessToken);
    setUser(u);
    void saveAuthSession({ accessToken, user: u });
  }, []);

  const value = useMemo(
    () => ({ token, user, isReady, signIn, signOut }),
    [token, user, isReady, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ficar dentro de AuthProvider');
  }
  return ctx;
}

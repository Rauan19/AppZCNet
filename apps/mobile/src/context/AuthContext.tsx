import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AuthUser = {
  clienteId: string;
  nome: string;
  /** Endereço vindo da operadora no login, quando existir nos dados do cliente. */
  endereco?: string | null;
};

type AuthContextValue = {
  token: string | null;
  user: AuthUser | null;
  signIn: (accessToken: string, user: AuthUser) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const signIn = useCallback((accessToken: string, u: AuthUser) => {
    setToken(accessToken);
    setUser(u);
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ token, user, signIn, signOut }),
    [token, user, signIn, signOut],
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

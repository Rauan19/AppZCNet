import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '../context/AuthContext';

const SESSION_KEY = 'zcnet_client_session_v1';

export type StoredAuthSession = {
  accessToken: string;
  user: AuthUser;
};

export async function loadAuthSession(): Promise<StoredAuthSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed == null || typeof parsed !== 'object') return null;
    const o = parsed as Record<string, unknown>;
    const accessToken = o.accessToken;
    const user = o.user;
    if (typeof accessToken !== 'string' || !accessToken.trim()) return null;
    if (user == null || typeof user !== 'object') return null;
    const u = user as Record<string, unknown>;
    if (typeof u.clienteId !== 'string' || typeof u.nome !== 'string') return null;
    return {
      accessToken,
      user: {
        clienteId: u.clienteId,
        nome: u.nome,
        endereco:
          typeof u.endereco === 'string' && u.endereco.trim()
            ? u.endereco.trim()
            : null,
      },
    };
  } catch {
    return null;
  }
}

export async function saveAuthSession(session: StoredAuthSession): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function clearAuthSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

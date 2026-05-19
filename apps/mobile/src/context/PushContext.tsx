import {
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import { usePushRegistration } from '../hooks/usePushRegistration';
import type { PushSetupStatus } from '../lib/pushNotifications';

type PushContextValue = {
  status: PushSetupStatus | null;
  lastError: string | null;
  retryRegister: () => Promise<void>;
};

const PushContext = createContext<PushContextValue | null>(null);

export function PushProvider({ children }: { children: ReactNode }) {
  const value = usePushRegistration();
  return (
    <PushContext.Provider value={value}>{children}</PushContext.Provider>
  );
}

export function usePush(): PushContextValue {
  const ctx = useContext(PushContext);
  if (!ctx) {
    throw new Error('usePush deve ficar dentro de PushProvider');
  }
  return ctx;
}

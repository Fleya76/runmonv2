import { ApiError } from '@runmon/api-client';
import type { AuthResponse, LoginInput, RegisterInput, User } from '@runmon/contracts';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { unregisterPushDevice } from '@/features/notifications';
import { session } from '@/shared/lib/api';
import { queryClient } from '@/shared/lib/query-client';
import { detectUpgradeRequired } from '@/shared/lib/upgrade-required';
import * as authApi from './auth-api';

type AuthState =
  | { status: 'restoring' }
  /** Une session est enregistrée mais le serveur est injoignable : on ne peut pas la vérifier. */
  | { status: 'unreachable' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User };

interface AuthContextValue {
  state: AuthState;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function withUpgradeCheck<T>(call: Promise<T>): Promise<T> {
  try {
    return await call;
  } catch (error) {
    detectUpgradeRequired(error);
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'restoring' });
  const [attempt, setAttempt] = useState(0);

  // Démarrage : restaure le jeton puis vérifie auprès du serveur qu'il est encore valide.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token = await session.restore();
      if (!token) {
        if (!cancelled) setState({ status: 'signed-out' });
        return;
      }
      try {
        const { user } = await authApi.fetchMe();
        if (!cancelled) setState({ status: 'signed-in', user });
      } catch (error) {
        if (cancelled || detectUpgradeRequired(error)) return;
        if (error instanceof ApiError && error.status === 401) {
          await session.clear();
          setState({ status: 'signed-out' });
        } else {
          setState({ status: 'unreachable' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Session refusée en cours d'utilisation (expirée, mot de passe changé ailleurs…).
  useEffect(
    () =>
      session.onRejected(() => {
        queryClient.clear();
        setState({ status: 'signed-out' });
      }),
    [],
  );

  const start = useCallback(async (response: AuthResponse) => {
    if (!response.session) throw new Error('Jeton de session attendu (transport "token")');
    await session.save(response.session.token);
    setState({ status: 'signed-in', user: response.user });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      signIn: async (input) => start(await withUpgradeCheck(authApi.login(input))),
      signUp: async (input) => start(await withUpgradeCheck(authApi.register(input))),
      signOut: async () => {
        try {
          // Tant que la session est valide : l'appareil ne notifiera plus ce compte.
          await unregisterPushDevice();
        } catch {
          // Hors ligne : le prochain compte connecté sur l'appareil reprendra son jeton.
        }
        try {
          await authApi.logout();
        } catch {
          // Hors ligne ou session déjà expirée : la déconnexion locale suffit.
        }
        await session.clear();
        queryClient.clear();
        setState({ status: 'signed-out' });
      },
      retry: () => {
        setState({ status: 'restoring' });
        setAttempt((n) => n + 1);
      },
    }),
    [state, start],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé sous <AuthProvider>');
  return context;
}

/** Utilisateur connecté ; à n'utiliser que dans l'espace protégé. */
export function useCurrentUser(): User {
  const { state } = useAuth();
  if (state.status !== 'signed-in') throw new Error('Aucun utilisateur connecté');
  return state.user;
}

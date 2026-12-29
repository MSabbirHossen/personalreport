import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, reload } from '@firebase/auth';
import { useQueryClient } from '@tanstack/react-query';
import type { SystemRole } from '@reportbd/shared';
import { api, ApiError } from '../services/api.js';
import { forgetPhoneGoogle, IS_APP, phoneGoogleToken, SITE_ORIGIN } from '../lib/platform.js';
import { getDevToken, setDevToken } from '../services/devSession.js';
import {
  auth,
  googleProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from '../config/firebase.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  roles: SystemRole[];
  orgId?: string;
  profile?: Record<string, string>;
  /** Was a member, until an administrator suspended them */
  suspended?: boolean;
}

/** `failed` means signed in, but the server could not say who this is or what they may do. */
type Status = 'loading' | 'signedOut' | 'ready' | 'failed';

interface AuthContextType {
  status: Status;
  user: AuthUser | null;
  error: unknown;
  /** True after choosing to sign out, so the next person does not start on this person's page. */
  leftOnPurpose: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginDemo: (role: SystemRole) => Promise<void>;
  registerWithEmail: (email: string, password: string, name: string, returnPath: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerification: (returnPath: string) => Promise<void>;
  /** Asks Firebase again whether the email is confirmed, then reloads the account. */
  recheckVerification: () => Promise<boolean>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const requireAuth = () => {
  if (!auth) throw new ApiError('NOT_CONFIGURED');
  return auth;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [leftOnPurpose, setLeftOnPurpose] = useState(false);

  /** Roles only ever come from the server. If it cannot answer, the person gets a retry, not a guess. */
  const loadUser = useCallback(async () => {
    try {
      const { user: current } = await api.getMe();
      setUser(current);
      setError(null);
      setLeftOnPurpose(false);
      setStatus('ready');
    } catch (err) {
      setUser(null);
      setError(err);
      setStatus('failed');
    }
  }, []);

  useEffect(() => {
    const restoreWithoutFirebase = () => {
      if (getDevToken()) return loadUser();
      setUser(null);
      setStatus('signedOut');
    };
    if (!auth) {
      restoreWithoutFirebase();
      return;
    }
    return onAuthStateChanged(auth, (account) => {
      if (account) loadUser();
      else restoreWithoutFirebase();
    });
  }, [loadUser]);

  const value = useMemo<AuthContextType>(() => {
    const sendVerification = async (returnPath: string) => {
      const account = requireAuth().currentUser;
      if (!account) throw new ApiError('UNAUTHORIZED');
      try {
        await sendEmailVerification(account, { url: `${SITE_ORIGIN}${returnPath}` });
      } catch (err: any) {
        // The return link only works for domains authorised in Firebase; the plain email always does
        if (!String(err?.code).includes('continue-uri')) throw err;
        await sendEmailVerification(account);
      }
    };

    return {
      status,
      user,
      error,
      leftOnPurpose,
      sendVerification,
      refreshUser: loadUser,
      loginWithEmail: async (email, password) => {
        await signInWithEmailAndPassword(requireAuth(), email.trim(), password);
        await loadUser();
      },
      loginWithGoogle: async () => {
        const instance = requireAuth();
        if (!googleProvider) throw new ApiError('NOT_CONFIGURED');
        if (IS_APP) await signInWithCredential(instance, GoogleAuthProvider.credential(await phoneGoogleToken()));
        else await signInWithPopup(instance, googleProvider);
        await loadUser();
      },
      loginDemo: async (role) => {
        setDevToken(`demo-${role}`);
        await loadUser();
      },
      registerWithEmail: async (email, password, name, returnPath) => {
        const { user: account } = await createUserWithEmailAndPassword(requireAuth(), email.trim(), password);
        // The account exists from here on; a failed name or email can be repeated later
        await updateProfile(account, { displayName: name.trim() }).catch(() => undefined);
        await sendVerification(returnPath).catch(() => undefined);
        await account.getIdToken(true);
        // The server may have created its record before the name was set above
        await api.updateProfile({ name: name.trim() }).catch(() => undefined);
        await loadUser();
      },
      resetPassword: async (email) => {
        try {
          await sendPasswordResetEmail(requireAuth(), email.trim());
        } catch (err: any) {
          // Do not reveal whether an address has an account
          if (err?.code !== 'auth/user-not-found') throw err;
        }
      },
      recheckVerification: async () => {
        const account = requireAuth().currentUser;
        if (!account) return false;
        await reload(account);
        if (!account.emailVerified) return false;
        await account.getIdToken(true);
        await loadUser();
        return true;
      },
      logout: async () => {
        setLeftOnPurpose(true);
        setDevToken(null);
        forgetPhoneGoogle().catch(() => undefined); // a failure here must not keep anyone signed in
        if (auth?.currentUser) await signOut(auth);
        queryClient.clear(); // the next person on this device must not see cached reports
        setUser(null);
        setStatus('signedOut');
      },
    };
  }, [status, user, error, leftOnPurpose, loadUser, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

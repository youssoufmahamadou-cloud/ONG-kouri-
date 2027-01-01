import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatFrenchDate } from '../lib/validation';
import { AccountStatus, UserRole, UtilisateurProfile } from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'youssoufmahamadou@gmail.com';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UtilisateurProfile | null;
  isAdmin: boolean;
  isValidated: boolean;
  loadingAuth: boolean;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapDocToProfile(
  uid: string,
  data: Record<string, unknown>
): UtilisateurProfile {
  const created = data.createdAt;
  return {
    uid,
    email: String(data.email || ''),
    displayName: String(data.displayName || 'Membre'),
    firstName: String(data.firstName || ''),
    lastName: String(data.lastName || ''),
    phone: String(data.phone || ''),
    position: String(data.position || ''),
    location: String(data.location || ''),
    role: (data.role as UserRole) || 'membre',
    status: (data.status as AccountStatus) || 'en_attente',
    createdAtText:
      created instanceof Timestamp
        ? formatFrenchDate(created.toDate())
        : undefined,
  };
}

async function ensureUserProfile(firebaseUser: User): Promise<UtilisateurProfile> {
  const ref = doc(db, 'utilisateurs', firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapDocToProfile(firebaseUser.uid, snap.data());
    }

    const email = (firebaseUser.email || '').trim();
    const isBootstrappedAdmin =
      firebaseUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;
    const rawName = (firebaseUser.displayName || email.split('@')[0] || 'Membre')
      .trim()
      .slice(0, 100);
    const parts = rawName.split(/\s+/);
    const firstName = (parts[0] || '').slice(0, 80);
    const lastName = (parts.slice(1).join(' ') || '').slice(0, 80);

    const newProfileData = {
      uid: firebaseUser.uid,
      email: email.slice(0, 120),
      displayName: rawName.length >= 2 ? rawName : 'Membre',
      firstName,
      lastName,
      phone: '',
      position: isBootstrappedAdmin ? 'Administrateur' : '',
      location: isBootstrappedAdmin ? 'Diffa' : '',
      role: (isBootstrappedAdmin ? 'admin' : 'membre') as UserRole,
      status: (isBootstrappedAdmin ? 'valide' : 'en_attente') as AccountStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfileData);

    return {
      uid: newProfileData.uid,
      email: newProfileData.email,
      displayName: newProfileData.displayName,
      firstName: newProfileData.firstName,
      lastName: newProfileData.lastName,
      phone: '',
      position: newProfileData.position,
      location: newProfileData.location,
      role: newProfileData.role,
      status: newProfileData.status,
      createdAtText: formatFrenchDate(new Date()),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `utilisateurs/${firebaseUser.uid}`);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UtilisateurProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError('');
      if (!nextUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const loaded = await ensureUserProfile(nextUser);
        setProfile(loaded);
      } catch {
        setAuthError(
          'Impossible de charger votre profil équipe. Vérifiez votre connexion.'
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = async () => {
    setAuthError('');
    setLoadingAuth(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError('Connexion annulée.');
      } else if (
        code === 'auth/network-request-failed' ||
        msg.includes('network-request-failed')
      ) {
        setAuthError('Connexion Internet requise pour se connecter.');
      } else if (
        code === 'auth/unauthorized-domain' ||
        msg.includes('unauthorized-domain')
      ) {
        const host = window.location.hostname;
        setAuthError(
          `Ce domaine (${host}) n’est pas encore autorisé dans Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (
        code === 'auth/popup-blocked' ||
        msg.includes('popup-blocked')
      ) {
        setAuthError(
          'La fenêtre Google a été bloquée par le navigateur. Autorisez les fenêtres contextuelles puis réessayez.'
        );
      } else {
        setAuthError(
          `La connexion n’a pas abouti (${code || 'erreur inconnue'}). Autorisez les fenêtres contextuelles et réessayez.`
        );
      }
    } finally {
      setLoadingAuth(false);
    }
  };

  const logout = async () => {
    setAuthError('');
    await signOut(auth);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!user) return;
    try {
      const snap = await getDoc(doc(db, 'utilisateurs', user.uid));
      if (snap.exists()) {
        setProfile(mapDocToProfile(user.uid, snap.data()));
      }
    } catch {
      // Ignore refresh error when offline
    }
  };

  const isAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email === BOOTSTRAPPED_ADMIN_EMAIL ||
      (profile?.role === 'admin' && profile?.status === 'valide'));
  const isValidated = isAdmin || profile?.status === 'valide';

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        isValidated,
        loadingAuth,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l’intérieur de AuthProvider.');
  }
  return ctx;
}

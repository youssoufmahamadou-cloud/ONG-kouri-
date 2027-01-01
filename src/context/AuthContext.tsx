import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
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
  authNotice: string;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearAuthFeedback: () => void;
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

async function ensureUserProfile(
  firebaseUser: User,
  overrideDisplayName?: string
): Promise<UtilisateurProfile> {
  const ref = doc(db, 'utilisateurs', firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapDocToProfile(firebaseUser.uid, snap.data());
    }

    const email = (firebaseUser.email || '').trim();
    const isBootstrappedAdmin =
      firebaseUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;
    const rawName = (
      overrideDisplayName ||
      firebaseUser.displayName ||
      email.split('@')[0] ||
      'Membre'
    )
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
  const [authNotice, setAuthNotice] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError('');
      setAuthNotice('');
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

  // Écoute temps réel uniquement tant que le compte est en attente,
  // afin d'entrer automatiquement dès que l'administrateur approuve.
  useEffect(() => {
    if (!user || profile?.status !== 'en_attente') return;
    const unsub = onSnapshot(
      doc(db, 'utilisateurs', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(mapDocToProfile(user.uid, snap.data()));
        }
      },
      () => {
        // Silencieux si hors ligne
      }
    );
    return unsub;
  }, [user, profile?.status]);

  const mapAuthErrorMessage = (err: unknown): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : '';

    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      return 'Connexion annulée.';
    }
    if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
      return 'Connexion Internet requise pour se connecter.';
    }
    if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
      return `Ce domaine (${window.location.hostname}) n’est pas encore autorisé dans Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
      return 'La fenêtre Google a été bloquée par le navigateur. Autorisez les fenêtres contextuelles puis réessayez.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'La connexion par e-mail et mot de passe n’est pas encore activée dans Firebase Console (Authentication → Sign-in method → E-mail/Mot de passe).';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Adresse e-mail ou mot de passe incorrect.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Un compte existe déjà avec cette adresse e-mail. Choisissez « Se connecter ».';
    }
    if (code === 'auth/weak-password') {
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    }
    if (code === 'auth/invalid-email') {
      return 'Adresse e-mail invalide.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Trop de tentatives. Patientez quelques minutes puis réessayez.';
    }
    return `La connexion n’a pas abouti (${code || 'erreur inconnue'}). Réessayez.`;
  };

  const signInWithGoogle = async () => {
    setAuthError('');
    setAuthNotice('');
    setLoadingAuth(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err));
    } finally {
      setLoadingAuth(false);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError('');
    setAuthNotice('');
    setLoadingAuth(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const loaded = await ensureUserProfile(cred.user);
      setProfile(loaded);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err));
    } finally {
      setLoadingAuth(false);
    }
  };

  const registerWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ) => {
    setAuthError('');
    setAuthNotice('');
    const cleanName = fullName.trim().slice(0, 100);
    if (cleanName.length < 2) {
      setAuthError('Indiquez votre nom complet (au moins 2 caractères).');
      return;
    }
    setLoadingAuth(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non bloquant
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non bloquant : l'administrateur reçoit quand même la demande
      }
      const loaded = await ensureUserProfile(cred.user, cleanName);
      setProfile(loaded);
      setAuthNotice(
        'Votre demande a bien été envoyée à l’administrateur. Dès son approbation, vous deviendrez membre.'
      );
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err));
    } finally {
      setLoadingAuth(false);
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Saisissez d’abord votre adresse e-mail.');
      return;
    }
    setLoadingAuth(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAuthNotice(
        `Un lien pour réinitialiser votre mot de passe a été envoyé à ${cleanEmail}.`
      );
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err));
    } finally {
      setLoadingAuth(false);
    }
  };

  const clearAuthFeedback = () => {
    setAuthError('');
    setAuthNotice('');
  };

  const logout = async () => {
    setAuthError('');
    setAuthNotice('');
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
        authNotice,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        clearAuthFeedback,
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

import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

const CACHE_KEY = 'ong_kouri_custom_logo_v1';

interface BrandingContextValue {
  customLogoUrl: string | null;
  saveCustomLogo: (dataUrl: string) => Promise<void>;
  resetCustomLogo: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue>({
  customLogoUrl: null,
  saveCustomLogo: async () => {},
  resetCustomLogo: async () => {},
});

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CACHE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let active = true;
    const loadLogo = async () => {
      if (!navigator.onLine) return;
      try {
        const snap = await getDoc(doc(db, 'parametres_publics', 'logo'));
        if (!active) return;
        if (snap.exists()) {
          const val = snap.data().logoData;
          if (typeof val === 'string' && val.length > 0) {
            setCustomLogoUrl(val);
            try {
              localStorage.setItem(CACHE_KEY, val);
            } catch {
              // Ignore storage quota
            }
            return;
          }
        }
        setCustomLogoUrl(null);
        try {
          localStorage.removeItem(CACHE_KEY);
        } catch {
          // Ignore
        }
      } catch {
        // Silencieux si hors ligne ou document absent
      }
    };
    loadLogo();
    return () => {
      active = false;
    };
  }, []);

  const saveCustomLogo = async (dataUrl: string) => {
    const path = 'parametres_publics/logo';
    try {
      await setDoc(doc(db, 'parametres_publics', 'logo'), {
        logoData: dataUrl,
        updatedAt: serverTimestamp(),
      });
      setCustomLogoUrl(dataUrl);
      try {
        localStorage.setItem(CACHE_KEY, dataUrl);
      } catch {
        // Ignore storage quota
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const resetCustomLogo = async () => {
    const path = 'parametres_publics/logo';
    try {
      await deleteDoc(doc(db, 'parametres_publics', 'logo'));
      setCustomLogoUrl(null);
      try {
        localStorage.removeItem(CACHE_KEY);
      } catch {
        // Ignore
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  return (
    <BrandingContext.Provider
      value={{ customLogoUrl, saveCustomLogo, resetCustomLogo }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}

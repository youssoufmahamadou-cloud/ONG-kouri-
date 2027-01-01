import {
  Clock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Shield,
  User,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AdminPanel } from '../components/AdminPanel';
import { KouriLogo } from '../components/KouriLogo';
import { MessagingPanel } from '../components/MessagingPanel';
import { useAuth } from '../context/AuthContext';
import { ONG_INFO } from '../data/ongInfo';
import { updateOwnProfile } from '../lib/teamService';
import { ROLE_LABELS } from '../types';

type TeamTab = 'messagerie' | 'profil' | 'admin';

export function TeamPage() {
  const {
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
  } = useAuth();

  const [tab, setTab] = useState<TeamTab>('messagerie');
  const [displayName, setDisplayName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState('');
  const [location, setLocation] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setPhone(profile.phone);
    setPosition(profile.position);
    setLocation(profile.location);
  }, [profile]);

  useEffect(() => {
    if (!isAdmin && tab === 'admin') {
      setTab('messagerie');
    }
  }, [isAdmin, tab]);

  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-[#4b524c]">
        Vérification de votre session…
      </div>
    );
  }

  // Non connecté
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="p-6 sm:p-8 rounded-2xl border border-[#dde2dd] bg-white space-y-6 text-center">
          <KouriLogo size="md" className="mx-auto" />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#141414]">
              Espace équipe
            </h1>
            <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
              Messagerie interne et appels réservés aux membres validés de l’ONG Kouri. Toutes les fonctions de gestion sont réservées exclusivement à l’administrateur.
            </p>
          </div>

          {authError && (
            <p
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {authError}
            </p>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loadingAuth}
            className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm sm:text-base transition cursor-pointer disabled:opacity-60"
          >
            {loadingAuth
              ? 'Connexion en cours…'
              : 'Se connecter avec Google'}
          </button>

          <p className="text-xs text-[#4b524c] leading-relaxed">
            Première connexion ? Votre compte sera automatiquement placé{' '}
            <strong>« En attente »</strong> jusqu’à validation par
            l’administrateur de l’ONG Kouri.
          </p>
        </div>
      </div>
    );
  }

  // Connecté mais en attente ou désactivé
  if (!isValidated) {
    const isDisabled = profile?.status === 'desactive';
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <div className="p-6 sm:p-8 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#dde2dd] text-[#257a1b] flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#141414]">
              {isDisabled
                ? 'Compte désactivé'
                : 'Compte en attente de validation'}
            </h1>
            <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
              {isDisabled
                ? 'Votre accès à l’espace équipe a été désactivé par l’administrateur.'
                : `Merci ${profile?.displayName || ''}. Votre demande d’accès avec l’adresse ${user.email} est enregistrée. Un administrateur de l’ONG Kouri doit valider votre compte et choisir votre rôle.`}
            </p>
            <p className="mt-2 text-xs text-[#4b524c]">
              Contact administrateur : {ONG_INFO.phoneDisplay} ·{' '}
              {ONG_INFO.email}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {!isDisabled && (
              <button
                type="button"
                onClick={refreshProfile}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#257a1b] text-white text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Actualiser mon statut</span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-[#141414] bg-white text-[#141414] text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await updateOwnProfile(profile.uid, {
      displayName,
      firstName,
      lastName,
      phone,
      position,
      location,
    });
    await refreshProfile();
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
      {/* En-tête Espace équipe */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#dde2dd]">
        <div>
          <p className="text-xs font-semibold text-[#257a1b]">
            Espace équipe · {profile ? ROLE_LABELS[profile.role] : 'Administrateur'}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold text-[#141414]">
            Bonjour {profile?.displayName || user.displayName || 'Membre'}
          </h1>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl border border-[#dde2dd] bg-[#f5f7f5] hover:bg-neutral-200 text-xs font-semibold text-[#141414] self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Déconnexion</span>
        </button>
      </div>

      {/* Navigation interne équipe */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTab('messagerie')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'messagerie'
              ? 'bg-[#257a1b] text-white'
              : 'bg-[#f5f7f5] text-[#141414]'
          }`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Messagerie</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'admin'
                ? 'bg-[#257a1b] text-white'
                : 'bg-[#f5f7f5] text-[#141414]'
            }`}
          >
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>Administration</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab('profil')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'profil'
              ? 'bg-[#257a1b] text-white'
              : 'bg-[#f5f7f5] text-[#141414]'
          }`}
        >
          <User className="w-4 h-4" aria-hidden="true" />
          <span>Mon profil</span>
        </button>
      </div>

      {tab === 'messagerie' && profile && (
        <MessagingPanel currentUser={profile} />
      )}

      {tab === 'admin' && isAdmin && <AdminPanel currentUid={user.uid} />}

      {tab === 'profil' && profile && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-xl p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-[#141414]">
            Mes informations
          </h2>
          {profileSaved && (
            <p className="p-3 rounded-xl bg-[#eef7ec] text-sm font-semibold text-[#1a5c12]">
              Profil mis à jour.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Nom affiché
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Poste / Fonction
              </label>
              <input
                type="text"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Ex. : Animateur terrain"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Prénom
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Nom
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Téléphone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4b524c] mb-1">
                Localité
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Diffa…"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#c7cec7] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer"
          >
            Enregistrer
          </button>
        </form>
      )}
    </div>
  );
}

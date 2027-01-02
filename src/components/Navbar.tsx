import {
  Briefcase,
  Home,
  Info,
  Layers,
  Mail,
  MessageSquare,
} from 'lucide-react';
import { useSiteContent } from '../context/SiteContentContext';
import { PublicRoute } from '../types';
import { KouriLogo } from './KouriLogo';

interface Props {
  route: PublicRoute;
  onNavigate: (next: PublicRoute) => void;
}

const NAV_ITEMS: { id: PublicRoute; label: string; icon: typeof Home }[] = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'apropos', label: 'À propos', icon: Info },
  { id: 'actions', label: 'Actions', icon: Layers },
  { id: 'candidatures', label: 'Postuler', icon: Briefcase },
  { id: 'contact', label: 'Contact', icon: Mail },
];

export function Navbar({ route, onNavigate }: Props) {
  const { texts } = useSiteContent();
  return (
    <>
      {/* En-tête unique (3 zones sur ordinateur, compact sur téléphone) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#dde2dd] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1 : Marque seule */}
          <button
            type="button"
            onClick={() => onNavigate('accueil')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg"
            aria-label={`Retour à l'accueil ${texts.shortName}`}
          >
            <KouriLogo size="sm" />
            <span className="font-display font-extrabold text-base md:text-lg tracking-tight text-[#141414] whitespace-nowrap shrink-0">
              {texts.shortName}
            </span>
          </button>

          {/* Zone 2 : Liens de navigation ordinateur */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-4 lg:gap-6"
          >
            {NAV_ITEMS.filter((i) => i.id !== 'candidatures').map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition cursor-pointer ${
                    active
                      ? 'text-[#257a1b] border-[#257a1b]'
                      : 'text-[#4b524c] border-transparent hover:text-[#141414]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onNavigate('equipe')}
              aria-label="Espace équipe — Messagerie"
              title="Messagerie interne des membres de l’équipe"
              className={`inline-flex items-center gap-1.5 text-[13px] lg:text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition cursor-pointer ${
                route === 'equipe'
                  ? 'text-[#257a1b] border-[#257a1b]'
                  : 'text-[#4b524c] border-transparent hover:text-[#141414]'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Équipe · Messagerie</span>
            </button>
          </nav>

          {/* Zone 3 : 1 action principale */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('candidatures')}
              className="hidden md:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              Postuler
            </button>
            <button
              type="button"
              onClick={() => onNavigate('equipe')}
              aria-label="Espace équipe — Messagerie"
              className={`md:hidden inline-flex items-center gap-2 min-h-[40px] px-3 py-1 rounded-xl border transition shrink-0 cursor-pointer ${
                route === 'equipe'
                  ? 'border-[#257a1b] bg-[#eef7ec] text-[#1a5c12]'
                  : 'border-[#cfe4cb] bg-[#f4faf3] text-[#141414]'
              }`}
            >
              <MessageSquare
                className="w-4 h-4 text-[#257a1b] shrink-0"
                aria-hidden="true"
              />
              <span className="flex flex-col items-start leading-none text-left">
                <span className="text-[11px] font-bold leading-tight whitespace-nowrap">
                  Équipe
                </span>
                <span className="text-[10px] font-medium text-[#257a1b] leading-tight whitespace-nowrap">
                  Messagerie
                </span>
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Barre de navigation fixe en bas sur téléphone (gros boutons icône + libellé) */}
      <nav
        aria-label="Menu mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#dde2dd] pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition cursor-pointer ${
                  active
                    ? 'text-[#257a1b]'
                    : 'text-[#4b524c] hover:text-[#141414]'
                }`}
              >
                <Icon
                  className="w-5 h-5 shrink-0"
                  strokeWidth={active ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] leading-tight whitespace-nowrap truncate max-w-full ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

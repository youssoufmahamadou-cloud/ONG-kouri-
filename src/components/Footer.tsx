import { ExternalLink, MessageSquare, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useSiteContent } from '../context/SiteContentContext';
import { PublicRoute } from '../types';

interface Props {
  onNavigate: (next: PublicRoute) => void;
}

export function Footer({ onNavigate }: Props) {
  const { texts, phoneHref, emailHref } = useSiteContent();
  const [updating, setUpdating] = useState(false);

  const handleForceUpdate = async () => {
    if (!navigator.onLine) return;
    setUpdating(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignorer et recharger malgré tout
    }
    const url = new URL(window.location.href);
    url.searchParams.set('maj', String(Date.now()));
    window.location.replace(url.toString());
  };

  return (
    <footer className="border-t border-[#dde2dd] bg-[#f5f7f5] pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <p className="font-display font-extrabold text-base text-[#141414]">
            {texts.shortName}
          </p>
          <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
            {texts.fullName}
          </p>
          <p className="mt-2 text-xs text-[#4b524c]">
            Siège : {texts.headquarters}
          </p>
        </div>

        <div>
          <p className="font-display font-bold text-sm text-[#141414]">
            {texts.footerContactTitle}
          </p>
          <ul className="mt-2.5 space-y-2 text-sm text-[#4b524c]">
            <li>
              <a
                href={phoneHref}
                className="hover:text-[#257a1b] font-medium tabular-nums"
              >
                {texts.phoneDisplay}
              </a>
            </li>
            <li>
              <a
                href={emailHref}
                className="hover:text-[#257a1b] font-medium"
              >
                {texts.email}
              </a>
            </li>
            <li>
              <a
                href={texts.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#257a1b]"
              >
                <span>{texts.footerWebsiteLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a
                href={texts.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#257a1b]"
              >
                <span>{texts.footerFacebookLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-display font-bold text-sm text-[#141414]">
            {texts.footerAccessTitle}
          </p>
          <div className="mt-2.5 flex flex-col items-start gap-2 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('candidatures')}
              className="text-[#4b524c] hover:text-[#257a1b] font-medium cursor-pointer"
            >
              Candidatures (dépôt gratuit)
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="text-[#4b524c] hover:text-[#257a1b] font-medium cursor-pointer"
            >
              {texts.homeBtnContact}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('equipe')}
              className="inline-flex items-center gap-1.5 text-[#141414] hover:text-[#257a1b] font-semibold cursor-pointer mt-1"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#257a1b]" aria-hidden="true" />
              <span>Espace équipe · Messagerie</span>
            </button>
            <p className="text-xs text-[#4b524c] leading-relaxed">
              Messages, groupes et appels réservés aux membres validés.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#dde2dd] px-4 sm:px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-xs text-[#4b524c] text-center sm:text-left">
            © {new Date().getFullYear()} {texts.shortName} — « {texts.slogan} »
          </p>
          <button
            type="button"
            disabled={updating}
            onClick={handleForceUpdate}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#257a1b] hover:text-[#1a5c12] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {updating ? 'Actualisation…' : 'Mettre à jour l’application'}
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}

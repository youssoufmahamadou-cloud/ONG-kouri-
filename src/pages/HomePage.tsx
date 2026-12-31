import {
  ArrowRight,
  Briefcase,
  Mail,
  ShieldCheck,
  Sprout,
  Users,
  Wheat,
} from 'lucide-react';
import { KouriLogo } from '../components/KouriLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useSiteContent } from '../context/SiteContentContext';
import { PublicRoute } from '../types';

interface Props {
  onNavigate: (next: PublicRoute) => void;
}

const DOMAIN_ICONS = [Wheat, Users, Sprout, ShieldCheck];

export function HomePage({ onNavigate }: Props) {
  const { texts, domains } = useSiteContent();

  return (
    <div className="bg-white">
      {/* Section Héros */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 md:pt-14 md:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 flex justify-center lg:justify-start">
            <div className="p-4 sm:p-6 bg-[#f5f7f5] border border-[#dde2dd] rounded-3xl inline-flex items-center justify-center">
              <KouriLogo size="lg" />
            </div>
          </div>

          <div className="lg:col-span-7 text-center lg:text-left">
            <p className="text-xs sm:text-sm font-semibold text-[#257a1b]">
              {texts.homeEyebrow}
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#141414] leading-[1.12] tracking-tight text-balance">
              {texts.slogan}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#4b524c] leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {texts.fullName} — {texts.status.toLowerCase()}.
            </p>

            {/* 3 gros boutons demandés */}
            <div className="mt-7 flex flex-col sm:flex-row flex-wrap gap-3 justify-center lg:justify-start">
              <button
                type="button"
                onClick={() => onNavigate('apropos')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm sm:text-base transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{texts.homeBtnDiscover}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('candidatures')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#141414] hover:bg-black text-white font-semibold text-sm sm:text-base transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{texts.homeBtnApply}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl border border-[#141414] bg-white hover:bg-[#f5f7f5] text-[#141414] font-semibold text-sm sm:text-base transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{texts.homeBtnContact}</span>
              </button>
            </div>

            <div className="mt-5 flex justify-center lg:justify-start">
              <PWAInstallButton variant="compact" />
            </div>
          </div>
        </div>
      </section>

      {/* Repères officiels vérifiés */}
      <section className="border-y border-[#dde2dd] bg-[#f5f7f5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xs font-semibold text-[#4b524c]">
              {texts.homeStat1Label}
            </p>
            <p className="mt-1 font-display text-base font-bold text-[#141414] tabular-nums">
              {texts.createdAt}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4b524c]">
              {texts.homeStat2Label}
            </p>
            <p className="mt-1 font-display text-base font-bold text-[#141414] tabular-nums">
              {texts.updatedAtLabel}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#4b524c]">
              {texts.homeStat3Label}
            </p>
            <p className="mt-1 font-display text-base font-bold text-[#141414]">
              {texts.headquarters}
            </p>
          </div>
        </div>
      </section>

      {/* Mission & Domaines d'intervention */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141414] tracking-tight">
            {texts.homeMissionTitle}
          </h2>
          <p className="mt-3 text-base text-[#4b524c] leading-relaxed">
            {texts.mission}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {domains.map((domain, index) => {
            const Icon = DOMAIN_ICONS[index];
            return (
              <div
                key={domain.id}
                className="p-5 rounded-2xl border border-[#dde2dd] bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#eef7ec] text-[#257a1b] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#141414]">
                    {domain.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
                    {domain.summary}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={() => onNavigate('actions')}
            className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-[#257a1b] hover:underline cursor-pointer"
          >
            <span>{texts.homeActionsLink}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Appel à candidatures gratuit */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 md:pb-20">
        <div className="p-6 sm:p-8 rounded-2xl bg-[#141414] text-white flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#6ee05a]">
              {texts.homeCtaBadge}
            </p>
            <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold leading-snug">
              {texts.homeCtaTitle}
            </h2>
            <p className="mt-2 text-sm text-neutral-300 leading-relaxed">
              {texts.homeCtaText}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('candidatures')}
              className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-[#257a1b] hover:bg-[#35a823] text-white font-semibold text-sm transition whitespace-nowrap cursor-pointer"
            >
              {texts.homeCtaButton}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

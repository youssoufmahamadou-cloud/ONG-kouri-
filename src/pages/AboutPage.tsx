import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { KouriLogo } from '../components/KouriLogo';
import { useSiteContent } from '../context/SiteContentContext';
import {
  AboutExtraInfo,
  EMPTY_ABOUT_EXTRA,
  fetchAboutExtraInfo,
  getCachedAboutExtra,
} from '../lib/aboutService';

const EXTRA_SECTIONS: Array<{ key: keyof AboutExtraInfo; title: string }> = [
  { key: 'historique', title: 'Historique détaillé' },
  { key: 'organigramme', title: 'Organigramme' },
  { key: 'agrement', title: 'Agrément officiel' },
  { key: 'partenaires', title: 'Partenaires' },
  { key: 'zonesIntervention', title: 'Zones d’intervention' },
];

export function AboutPage() {
  const { texts, objectives, values } = useSiteContent();
  const [extraInfo, setExtraInfo] = useState<AboutExtraInfo>(() => {
    try {
      return getCachedAboutExtra();
    } catch {
      return { ...EMPTY_ABOUT_EXTRA };
    }
  });

  useEffect(() => {
    let active = true;
    fetchAboutExtraInfo().then((data) => {
      if (active) setExtraInfo(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const filledSections = EXTRA_SECTIONS.filter(
    (s) => extraInfo[s.key].trim().length > 0
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-10">
      {/* En-tête de présentation */}
      <section className="flex flex-col sm:flex-row sm:items-center gap-6 pb-8 border-b border-[#dde2dd]">
        <KouriLogo size="md" className="rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] p-2" />
        <div>
          <p className="text-xs font-semibold text-[#257a1b]">
            {texts.aboutEyebrow}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#141414] leading-tight">
            {texts.fullName}
          </h1>
          <p className="mt-2 text-sm text-[#4b524c] leading-relaxed">
            {texts.status} · Créée le {texts.createdAt} · Réactualisée en{' '}
            {texts.updatedAtLabel} · Siège : {texts.headquarters}.
          </p>
        </div>
      </section>

      {/* Vision et Mission */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[#f5f7f5] border border-[#dde2dd]">
          <h2 className="font-display text-lg font-bold text-[#141414]">
            {texts.aboutVisionTitle}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#141414] leading-relaxed">
            {texts.vision}
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#eef7ec] border border-[#cfe4cb]">
          <h2 className="font-display text-lg font-bold text-[#141414]">
            {texts.aboutMissionTitle}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#141414] leading-relaxed">
            {texts.mission}
          </p>
        </div>
      </section>

      {/* Objectifs */}
      <section>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141414]">
          {texts.aboutObjectivesTitle}
        </h2>
        <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {objectives.map((obj, idx) => (
            <li
              key={`${idx}-${obj}`}
              className="flex items-start gap-3 p-4 rounded-xl border border-[#dde2dd] bg-white"
            >
              <CheckCircle2
                className="w-5 h-5 text-[#257a1b] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="text-sm sm:text-base text-[#141414] leading-snug">
                {obj}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Valeurs */}
      <section>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141414]">
          {texts.aboutValuesTitle}
        </h2>
        <div className="mt-5 divide-y divide-[#dde2dd] border border-[#dde2dd] rounded-2xl overflow-hidden bg-white">
          {values.map((val, idx) => (
            <div
              key={`${idx}-${val.title}`}
              className="p-4 sm:p-5 flex items-start gap-4"
            >
              <span className="font-display text-sm font-bold text-[#257a1b] tabular-nums w-6 shrink-0 pt-0.5">
                {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-[#141414]">
                  {val.title}
                </h3>
                {val.description && (
                  <p className="mt-1 text-sm text-[#4b524c]">
                    {val.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Informations complémentaires (visibles uniquement lorsqu'elles sont renseignées) */}
      {filledSections.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#141414]">
            Informations complémentaires
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filledSections.map((sec) => (
              <div
                key={sec.key}
                className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white"
              >
                <h3 className="font-display text-base font-bold text-[#141414]">
                  {sec.title}
                </h3>
                <p className="mt-2 text-sm text-[#4b524c] leading-relaxed whitespace-pre-line">
                  {extraInfo[sec.key]}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

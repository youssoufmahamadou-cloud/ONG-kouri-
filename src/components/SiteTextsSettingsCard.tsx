import { RotateCcw, Save, Search } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useSiteContent } from '../context/SiteContentContext';
import {
  DEFAULT_SITE_TEXTS,
  SITE_TEXT_FIELDS,
  SITE_TEXT_SECTIONS,
  SiteTextKey,
  SiteTextOverrides,
  SiteTextSectionId,
} from '../lib/siteTexts';

export function SiteTextsSettingsCard() {
  const { texts, overrides, saveOverrides, resetAll } = useSiteContent();
  const [section, setSection] = useState<SiteTextSectionId>('identite');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<SiteTextOverrides>({ ...overrides });
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setDraft({ ...overrides });
  }, [overrides]);

  const query = search.trim().toLowerCase();

  const visibleFields = useMemo(() => {
    if (query) {
      return SITE_TEXT_FIELDS.filter((f) => {
        const currentVal = (draft[f.key] ?? texts[f.key] ?? '').toLowerCase();
        return (
          f.label.toLowerCase().includes(query) ||
          (f.hint || '').toLowerCase().includes(query) ||
          currentVal.includes(query)
        );
      });
    }
    return SITE_TEXT_FIELDS.filter((f) => f.section === section);
  }, [query, section, draft, texts]);

  const modifiedCount = useMemo(() => {
    return SITE_TEXT_FIELDS.filter((f) => {
      const val = draft[f.key];
      if (typeof val !== 'string') return false;
      if (f.allowEmpty) return val.trim().length > 0;
      return val.trim().length > 0 && val.trim() !== DEFAULT_SITE_TEXTS[f.key];
    }).length;
  }, [draft]);

  const handleFieldChange = (key: SiteTextKey, value: string) => {
    setMsg('');
    setErr('');
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetField = (key: SiteTextKey) => {
    setMsg('');
    setErr('');
    setDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    for (const f of SITE_TEXT_FIELDS) {
      if (!f.isUrl) continue;
      const val = (draft[f.key] ?? '').trim();
      if (val && !/^https?:\/\/.+/.test(val)) {
        setErr(
          `Le champ « ${f.label} » doit commencer par https:// ou http://.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await saveOverrides(draft);
      setDraft({ ...saved });
      setMsg(
        'Textes enregistrés et mis à jour immédiatement dans toute l’application.'
      );
    } catch {
      setErr('Impossible d’enregistrer les modifications pour le moment.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await resetAll();
      setDraft({});
      setConfirmReset(false);
      setMsg('Tous les textes ont été remis à leur version d’origine.');
    } catch {
      setErr('Impossible de réinitialiser les textes pour le moment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-5">
      <div>
        <h3 className="font-display text-lg font-bold text-[#141414]">
          Modifier tous les textes de l’application
        </h3>
        <p className="mt-1 text-sm text-[#4b524c] leading-relaxed">
          Choisissez une page ci-dessous ou recherchez un mot pour modifier
          n’importe quel texte. Les changements s’appliquent immédiatement sans
          republier.
        </p>
      </div>

      {/* Recherche rapide */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#4b524c] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un texte (ex. slogan, mission, téléphone…)"
          className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm text-[#141414]"
        />
      </div>

      {/* Onglets de section */}
      {!query && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {SITE_TEXT_SECTIONS.map((sec) => {
            const active = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSection(sec.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#257a1b] text-white'
                    : 'bg-[#f5f7f5] text-[#141414] hover:bg-[#e8ece8]'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        {visibleFields.length === 0 ? (
          <p className="text-sm text-[#4b524c] py-4">
            Aucun texte ne correspond à votre recherche.
          </p>
        ) : (
          <div className="space-y-4">
            {visibleFields.map((field) => {
              const hasOverride =
                typeof draft[field.key] === 'string' &&
                (field.allowEmpty
                  ? draft[field.key]!.trim().length > 0
                  : draft[field.key] !== DEFAULT_SITE_TEXTS[field.key]);
              const value =
                typeof draft[field.key] === 'string'
                  ? draft[field.key]!
                  : DEFAULT_SITE_TEXTS[field.key];

              return (
                <div
                  key={field.key}
                  className="p-3.5 rounded-xl border border-[#dde2dd] bg-[#fafbfa] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <label
                      htmlFor={`site-text-${field.key}`}
                      className="text-sm font-semibold text-[#141414]"
                    >
                      {field.label}
                    </label>
                    {hasOverride && (
                      <button
                        type="button"
                        onClick={() => handleResetField(field.key)}
                        className="text-xs font-semibold text-[#257a1b] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Remettre d’origine
                      </button>
                    )}
                  </div>

                  {field.hint && (
                    <p className="text-xs text-[#4b524c]">{field.hint}</p>
                  )}

                  {field.rows && field.rows > 1 ? (
                    <textarea
                      id={`site-text-${field.key}`}
                      rows={field.rows}
                      maxLength={field.maxLength}
                      value={value}
                      onChange={(e) =>
                        handleFieldChange(field.key, e.target.value)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#c7cec7] bg-white text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-[#257a1b]/25 focus:border-[#257a1b] resize-y"
                    />
                  ) : (
                    <input
                      id={`site-text-${field.key}`}
                      type={field.isUrl ? 'url' : 'text'}
                      maxLength={field.maxLength}
                      value={value}
                      onChange={(e) =>
                        handleFieldChange(field.key, e.target.value)
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#c7cec7] bg-white text-sm text-[#141414] focus:outline-none focus:ring-2 focus:ring-[#257a1b]/25 focus:border-[#257a1b]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#dde2dd]">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>
              {saving
                ? 'Enregistrement…'
                : modifiedCount > 0
                  ? `Enregistrer les textes (${modifiedCount} modifié${modifiedCount > 1 ? 's' : ''})`
                  : 'Enregistrer les textes'}
            </span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-[#dde2dd] bg-[#f5f7f5] hover:bg-red-50 hover:text-red-700 text-xs sm:text-sm font-semibold text-[#141414] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Tout remettre d’origine</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-red-700">
                Confirmer la réinitialisation ?
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleResetAll}
                className="min-h-[38px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Oui, réinitialiser
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmReset(false)}
                className="min-h-[38px] px-3 rounded-lg border border-[#dde2dd] bg-white text-xs font-semibold text-[#141414] cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </form>

      {msg && (
        <p
          role="status"
          className="p-3 rounded-xl bg-[#eef7ec] border border-[#cfe4cb] text-sm font-semibold text-[#1a5c12]"
        >
          {msg}
        </p>
      )}
      {err && (
        <p
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {err}
        </p>
      )}
    </section>
  );
}

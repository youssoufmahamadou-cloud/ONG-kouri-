import { Save, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  ABOUT_EXTRA_LIMITS,
  AboutExtraInfo,
  EMPTY_ABOUT_EXTRA,
  fetchAboutExtraInfo,
  hasAnyAboutExtra,
  saveAboutExtraInfo,
} from '../lib/aboutService';

const FIELD_CONFIG: Array<{
  key: keyof AboutExtraInfo;
  label: string;
  placeholder: string;
  rows: number;
}> = [
  {
    key: 'historique',
    label: 'Historique détaillé',
    placeholder: 'Ex. principales étapes depuis la création en 2001…',
    rows: 4,
  },
  {
    key: 'organigramme',
    label: 'Organigramme',
    placeholder: 'Ex. Assemblée générale, Bureau exécutif, Direction…',
    rows: 3,
  },
  {
    key: 'agrement',
    label: 'Agrément officiel',
    placeholder: 'Ex. numéro et date de l’arrêté d’agrément…',
    rows: 2,
  },
  {
    key: 'partenaires',
    label: 'Partenaires',
    placeholder: 'Ex. partenaires techniques et financiers…',
    rows: 3,
  },
  {
    key: 'zonesIntervention',
    label: 'Zones d’intervention précises',
    placeholder: 'Ex. communes, départements ou régions d’action…',
    rows: 3,
  },
];

export function AboutSettingsCard() {
  const [form, setForm] = useState<AboutExtraInfo>({ ...EMPTY_ABOUT_EXTRA });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    fetchAboutExtraInfo()
      .then((data) => {
        if (active) setForm(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const saved = await saveAboutExtraInfo(form);
      setForm(saved);
      setMsg(
        hasAnyAboutExtra(saved)
          ? 'Informations enregistrées. Seules les rubriques renseignées s’affichent sur la page À propos.'
          : 'Aucune rubrique renseignée : la section reste masquée sur la page À propos.'
      );
    } catch {
      setErr('Impossible d’enregistrer ces informations.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const cleared = await saveAboutExtraInfo({ ...EMPTY_ABOUT_EXTRA });
      setForm(cleared);
      setMsg('Rubriques effacées : la section est désormais masquée sur la page À propos.');
    } catch {
      setErr('Impossible d’effacer ces informations.');
    } finally {
      setSaving(false);
    }
  };

  const anyFilled = hasAnyAboutExtra(form);

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-4">
      <div>
        <h3 className="font-display text-base font-bold text-[#141414]">
          Informations complémentaires (page À propos)
        </h3>
        <p className="mt-1 text-sm text-[#4b524c] leading-relaxed">
          Toutes ces rubriques sont facultatives. Tant qu’un champ est vide, il
          n’apparaît pas sur la page publique « À propos ».
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-[#4b524c]">Chargement…</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {FIELD_CONFIG.map(({ key, label, placeholder, rows }) => (
            <div key={key}>
              <label
                htmlFor={`about-extra-${key}`}
                className="block text-sm font-semibold text-[#141414] mb-1"
              >
                {label}
              </label>
              <textarea
                id={`about-extra-${key}`}
                rows={rows}
                maxLength={ABOUT_EXTRA_LIMITS[key]}
                value={form[key]}
                placeholder={placeholder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, [key]: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#c7cec7] bg-white text-sm text-[#141414] placeholder:text-[#7c837d] focus:outline-none focus:ring-2 focus:ring-[#257a1b]/30 focus:border-[#257a1b]"
              />
            </div>
          ))}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Enregistrement…' : 'Enregistrer'}</span>
            </button>

            {anyFilled && (
              <button
                type="button"
                disabled={saving}
                onClick={handleClear}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#dde2dd] bg-[#f5f7f5] hover:bg-red-50 hover:text-red-700 text-sm font-semibold text-[#141414] cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Tout effacer et masquer</span>
              </button>
            )}
          </div>
        </form>
      )}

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

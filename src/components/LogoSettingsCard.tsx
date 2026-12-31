import { RotateCcw, Upload } from 'lucide-react';
import { ChangeEvent, useState } from 'react';
import { useBranding } from '../context/BrandingContext';
import { compressImageToDataUrl } from '../lib/mediaUtils';
import { KouriLogo } from './KouriLogo';

export function LogoSettingsCard() {
  const { customLogoUrl, saveCustomLogo, resetCustomLogo } = useBranding();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handlePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMsg('');
    setErr('');
    setBusy(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      await saveCustomLogo(compressed.dataUrl);
      setMsg('Logo enregistré et affiché immédiatement partout dans l’application.');
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer ce logo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setMsg('');
    setErr('');
    setBusy(true);
    try {
      await resetCustomLogo();
      setMsg('Logo officiel initial rétabli.');
    } catch {
      setErr('Impossible de réinitialiser le logo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-[#dde2dd] bg-white space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-24 h-24 rounded-2xl border border-[#dde2dd] bg-[#f5f7f5] flex items-center justify-center p-2 shrink-0">
          <KouriLogo size="md" className="w-20 h-20" />
        </div>
        <div className="space-y-2 flex-1">
          <h3 className="font-display text-base font-bold text-[#141414]">
            Logo de l’ONG Kouri
          </h3>
          <p className="text-sm text-[#4b524c] leading-relaxed">
            Votre logo officiel (extrait de votre PDF) est déjà affiché dans
            toute l’application. Si vous souhaitez le remplacer depuis votre
            téléphone ou ordinateur, choisissez une image{' '}
            <strong>PNG, JPG ou WebP</strong> : elle sera optimisée
            automatiquement et appliquée sans republier.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold cursor-pointer">
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? 'Enregistrement…' : 'Changer le logo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={busy}
                onChange={handlePick}
                className="sr-only"
              />
            </label>

            {customLogoUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#dde2dd] bg-[#f5f7f5] hover:bg-neutral-200 text-sm font-semibold text-[#141414] cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Revenir au logo initial</span>
              </button>
            )}
          </div>
        </div>
      </div>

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

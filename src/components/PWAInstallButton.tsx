import { useEffect, useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const APK_URL = '/ONG-Kouri.apk';

interface Props {
  variant?: 'primary' | 'secondary' | 'compact';
}

export function PWAInstallButton({ variant = 'secondary' }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);
  const [apkStarted, setApkStarted] = useState(false);

  useEffect(() => {
    if (isInstalled || isIOS || !navigator.onLine) return;
    let active = true;
    fetch(APK_URL, { method: 'HEAD' })
      .then((res) => {
        if (!active) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        setApkAvailable(res.ok && !ct.includes('text/html'));
      })
      .catch(() => {
        if (active) setApkAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [isInstalled, isIOS]);

  if (isInstalled) {
    return null;
  }

  const triggerApkDownload = () => {
    const a = document.createElement('a');
    a.href = APK_URL;
    a.download = 'ONG-Kouri.apk';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setApkStarted(true);
    setShowGuide(true);
  };

  const handleClick = async () => {
    if (!isIOS && apkAvailable) {
      triggerApkDownload();
      return;
    }
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#141414] hover:bg-black text-white font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'compact'
        ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#dde2dd] bg-white hover:bg-[#f5f7f5] text-[#141414] font-semibold text-xs transition whitespace-nowrap shrink-0 cursor-pointer'
        : 'inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#141414] bg-white hover:bg-[#f5f7f5] text-[#141414] font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer';

  const buttonLabel =
    !isIOS && apkAvailable ? 'Télécharger l’appli (.apk)' : 'Installer l’appli';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-neutral-300 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#eef7ec] text-[#257a1b] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="install-guide-title"
                    className="font-display text-lg font-bold text-[#141414]"
                  >
                    {apkStarted
                      ? 'Téléchargement lancé'
                      : 'Installer sur téléphone'}
                  </h2>
                  <p className="text-xs text-[#4b524c]">
                    {apkStarted
                      ? 'Fichier Android officiel ONG Kouri'
                      : 'Accès rapide, même avec une faible connexion'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-[#f5f7f5] text-[#4b524c] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#141414] leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    1.
                  </span>
                  <span>
                    Ouvrez cette page dans <strong>Safari</strong> puis touchez
                    l’icône <strong>Partager</strong>{' '}
                    <Share2 className="inline w-4 h-4 -mt-0.5" aria-hidden="true" />.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    2.
                  </span>
                  <span>
                    Faites défiler et choisissez{' '}
                    <strong>« Sur l’écran d’accueil »</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    3.
                  </span>
                  <span>
                    Touchez <strong>Ajouter</strong> : l’icône ONG Kouri
                    apparaît sur votre téléphone.
                  </span>
                </li>
              </ol>
            ) : apkStarted ? (
              <div className="mt-5 space-y-4">
                <ol className="space-y-3 text-sm text-[#141414] leading-relaxed">
                  <li className="flex items-start gap-3">
                    <span className="font-display font-bold text-[#257a1b] shrink-0">
                      1.
                    </span>
                    <span>
                      Une fois le téléchargement terminé, ouvrez le fichier{' '}
                      <strong>ONG-Kouri.apk</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-display font-bold text-[#257a1b] shrink-0">
                      2.
                    </span>
                    <span>
                      Si Android le demande, autorisez l’installation depuis
                      votre navigateur.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-display font-bold text-[#257a1b] shrink-0">
                      3.
                    </span>
                    <span>
                      Appuyez sur <strong>Installer</strong> : l’application{' '}
                      <strong>ONG Kouri</strong> apparaît sur votre téléphone.
                    </span>
                  </li>
                </ol>
                <a
                  href={APK_URL}
                  download="ONG-Kouri.apk"
                  className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl border border-[#257a1b] bg-[#eef7ec] text-[#1a5c12] font-semibold text-sm hover:bg-[#dfeedc] transition"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Relancer le téléchargement (.apk)</span>
                </a>
              </div>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#141414] leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    1.
                  </span>
                  <span>
                    Sur <strong>Android (Chrome)</strong>, touchez le menu{' '}
                    <strong>⋮</strong> en haut à droite du navigateur.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    2.
                  </span>
                  <span>
                    Sélectionnez <strong>« Installer l’application »</strong> ou{' '}
                    <strong>« Ajouter à l’écran d’accueil »</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-display font-bold text-[#257a1b] shrink-0">
                    3.
                  </span>
                  <span>
                    Validez : l’application s’ouvre ensuite comme une vraie
                    application mobile.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[48px] rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white font-semibold text-sm transition cursor-pointer"
            >
              J’ai compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}

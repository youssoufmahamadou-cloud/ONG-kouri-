import { useEffect, useState } from 'react';
import { useBranding } from '../context/BrandingContext';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function KouriLogo({ size = 'md', className = '' }: Props) {
  const { customLogoUrl } = useBranding();
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-40 h-40 sm:w-52 sm:h-52'
        : 'w-14 h-14';

  const defaultSrc = size === 'lg' ? '/logo-kouri.png' : '/logo-kouri-sm.png';
  const src = customLogoUrl || defaultSrc;

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`${sizeClass} rounded-xl bg-[#257a1b] text-white flex flex-col items-center justify-center font-display font-bold leading-tight select-none shrink-0 ${className}`}
        aria-label="Logo ONG Kouri"
      >
        <span className={size === 'lg' ? 'text-3xl' : 'text-xs'}>ONG</span>
        <span className={size === 'lg' ? 'text-3xl' : 'text-[10px]'}>KOURI</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Logo officiel de l'ONG Kouri"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} object-contain shrink-0 ${className}`}
    />
  );
}

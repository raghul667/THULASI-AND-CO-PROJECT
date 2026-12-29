import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';

export function SafeImage({
  src,
  alt = 'Construction Material',
  className = 'w-full h-full object-cover',
  fallbackClassName = '',
  iconClassName = 'w-8 h-8 text-[#263238]',
  label,
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={`w-full h-full bg-[#F8F6F1] border border-[#DED9CE] flex flex-col items-center justify-center p-3 text-center ${fallbackClassName}`}
      >
        <div className="w-11 h-11 rounded-lg bg-[#EAE6DD] border border-[#B58A4A]/40 flex items-center justify-center">
          <Building2 className={iconClassName} />
        </div>
        {label && (
          <span className="mt-2 text-[11px] font-semibold text-[#737373] line-clamp-1 px-2">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

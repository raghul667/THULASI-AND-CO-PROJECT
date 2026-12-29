import { Link } from 'react-router-dom';

/**
 * Architectural building/house emblem and wordmark for Srii Thulasi Trader's.
 */
export function BrandLogo({
  variant = 'light',
  size = 'md',
  showSubtitle = true,
  companyName = "Srii Thulasi Trader's",
  subtitle = 'Construction Materials Management Platform',
  to = '/',
  className = '',
}) {
  const isDarkSurface = variant === 'dark';

  const sizeConfig = {
    sm: {
      iconBox: 'w-9 h-9',
      title: 'text-sm sm:text-base',
      subtitle: 'text-[10px]',
      gap: 'gap-2.5',
    },
    md: {
      iconBox: 'w-11 h-11',
      title: 'text-base sm:text-lg',
      subtitle: 'text-[10.5px] sm:text-[11px]',
      gap: 'gap-3',
    },
    lg: {
      iconBox: 'w-14 h-14',
      title: 'text-xl sm:text-2xl',
      subtitle: 'text-xs',
      gap: 'gap-3.5',
    },
  };

  const styles = sizeConfig[size] || sizeConfig.md;

  const content = (
    <div className={`inline-flex items-center ${styles.gap} group ${className}`}>
      <div
        className={`${styles.iconBox} relative flex-shrink-0 rounded-lg flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.02] ${
          isDarkSurface
            ? 'bg-[#1C262B] border border-[#B58A4A]/70 shadow-sm'
            : 'bg-[#263238] border border-[#B58A4A]/70 shadow-sm'
        }`}
      >
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[70%] h-[70%]"
          aria-hidden="true"
        >
          <path
            d="M7 22L24 8L41 22"
            stroke="#B58A4A"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 22.5L24 12.5L36 22.5"
            stroke="#F8F6F1"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.9"
          />
          <path
            d="M13 22V38H35V22"
            stroke="#F8F6F1"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 38V27.5C20.5 26.1193 21.6193 25 23 25H25C26.3807 25 27.5 26.1193 27.5 27.5V38"
            stroke="#B58A4A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect x="15.5" y="25.5" width="2.5" height="4" rx="0.5" fill="#B58A4A" fillOpacity="0.9" />
          <rect x="30" y="25.5" width="2.5" height="4" rx="0.5" fill="#B58A4A" fillOpacity="0.9" />
          <path
            d="M8 38.5H40"
            stroke="#B58A4A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex flex-col leading-tight min-w-0">
        <span
          className={`brand-wordmark font-extrabold truncate ${styles.title} ${
            isDarkSurface ? 'text-[#F8F6F1]' : 'text-[#263238]'
          }`}
        >
          {companyName}
        </span>
        {showSubtitle && (
          <span
            className={`${styles.subtitle} font-medium tracking-wide mt-0.5 truncate ${
              isDarkSurface ? 'text-[#E5D3B3]' : 'text-[#737373]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );

  if (!to) {
    return content;
  }

  return (
    <Link
      to={to}
      className="inline-flex focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A45] rounded-xl"
    >
      {content}
    </Link>
  );
}

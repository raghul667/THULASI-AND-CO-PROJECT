import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const STYLE_MAP = {
  error: {
    container: 'bg-[#FBF0F0] border-[#ECC0C0] text-[#7D2E2E]',
    icon: AlertCircle,
    iconColor: 'text-[#C65353]',
  },
  success: {
    container: 'bg-[#EDF3F1] border-[#B8D1C9] text-[#1F3D35]',
    icon: CheckCircle2,
    iconColor: 'text-[#315B50]',
  },
  warning: {
    container: 'bg-[#FAF6EC] border-[#E9D6A9] text-[#6B501B]',
    icon: AlertTriangle,
    iconColor: 'text-[#C49A45]',
  },
  info: {
    container: 'bg-[#F8F6F1] border-[#DED9CE] text-[#263238]',
    icon: Info,
    iconColor: 'text-[#B58A4A]',
  },
};

export function AlertBanner({ type = 'info', title, message, onClose, className = '' }) {
  if (!message && !title) return null;

  const config = STYLE_MAP[type] || STYLE_MAP.info;
  const Icon = config.icon;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${config.container} ${className}`}
    >
      <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${config.iconColor}`} />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        {message && <p className="text-xs sm:text-sm opacity-90 mt-0.5">{message}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="p-1 rounded-lg opacity-70 hover:opacity-100 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

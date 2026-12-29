import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const TOAST_STYLES = {
  success: {
    border: 'border-l-4 border-l-[#315B50] border-[#DED9CE]',
    icon: CheckCircle2,
    iconColor: 'text-[#315B50]',
  },
  error: {
    border: 'border-l-4 border-l-[#C65353] border-[#DED9CE]',
    icon: AlertCircle,
    iconColor: 'text-[#C65353]',
  },
  info: {
    border: 'border-l-4 border-l-[#B58A4A] border-[#DED9CE]',
    icon: Info,
    iconColor: 'text-[#B58A4A]',
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-50 flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const config = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = config.icon;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-slide-in-right bg-[#FFFFFF] border rounded-lg shadow-elevated p-4 flex items-start gap-3 ${config.border}`}
          >
            <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${config.iconColor}`} />
            <div className="flex-1 min-w-0">
              {toast.title && (
                <p className="text-xs font-bold uppercase tracking-wider text-[#263238]">
                  {toast.title}
                </p>
              )}
              <p className="text-sm text-[#737373] mt-0.5 leading-snug">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Close notification"
              className="text-[#737373] hover:text-[#263238] p-1 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

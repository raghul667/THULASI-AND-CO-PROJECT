import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#B58A4A] text-white hover:bg-[#9F773D] border border-[#B58A4A] shadow-gold focus-visible:ring-[#B58A4A]',
  secondary:
    'bg-[#263238] text-[#F8F6F1] hover:bg-[#1C262B] border border-[#263238] shadow-architectural focus-visible:ring-[#263238]',
  gold:
    'bg-[#B58A4A] text-white font-semibold hover:bg-[#9F773D] border border-[#B58A4A] shadow-gold focus-visible:ring-[#B58A4A]',
  outline:
    'bg-[#FFFFFF] text-[#263238] border border-[#263238]/35 hover:border-[#263238] hover:bg-[#EAE6DD] focus-visible:ring-[#263238]',
  outlineLight:
    'bg-transparent text-[#F8F6F1] border border-[#F8F6F1]/35 hover:bg-white/10 hover:border-[#B58A4A] focus-visible:ring-[#B58A4A]',
  ghost:
    'bg-transparent text-[#263238] hover:bg-[#EAE6DD] border border-transparent focus-visible:ring-[#263238]',
  danger:
    'bg-[#C65353] text-white hover:bg-[#A53E3E] border border-[#C65353] focus-visible:ring-[#C65353]',
};

const SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs rounded-lg gap-1.5',
  md: 'px-5 py-2.5 text-sm rounded-lg gap-2',
  lg: 'px-6 py-3.5 text-sm sm:text-base rounded-lg gap-2.5',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  className = '',
  type = 'button',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
      ) : (
        LeftIcon && <LeftIcon className="w-4 h-4 flex-shrink-0" />
      )}
      <span>{children}</span>
      {!loading && RightIcon && <RightIcon className="w-4 h-4 flex-shrink-0" />}
    </button>
  );
}

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function Input({
  label,
  id,
  name,
  type = 'text',
  icon: Icon,
  error,
  hint,
  required = false,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || name;
  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-[#263238]"
        >
          {label}
          {required && <span className="text-[#B58A4A] ml-1">*</span>}
        </label>
      )}

      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Icon className="w-4 h-4 text-[#737373]" />
          </div>
        )}

        <input
          id={inputId}
          name={name}
          type={resolvedType}
          required={required}
          className={`w-full rounded-lg border bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#263238] placeholder:text-[#737373]/75 transition-all duration-200 focus:outline-none focus:ring-2 ${
            Icon ? 'pl-10' : ''
          } ${isPassword ? 'pr-10' : ''} ${
            error
              ? 'border-[#C65353] focus:border-[#C65353] focus:ring-[#C65353]/20'
              : 'border-[#DED9CE] hover:border-[#B58A4A]/60 focus:border-[#B58A4A] focus:ring-[#B58A4A]/20'
          }`}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#737373] hover:text-[#263238] transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>

      {error && <p className="text-xs font-medium text-[#C65353]">{error}</p>}
      {!error && hint && <p className="text-xs text-[#737373]">{hint}</p>}
    </div>
  );
}

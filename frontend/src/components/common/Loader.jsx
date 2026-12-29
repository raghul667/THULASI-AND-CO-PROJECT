import { Loader2 } from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';

export function Spinner({ size = 'md', className = '' }) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-9 h-9',
  };

  return (
    <Loader2
      className={`animate-spin text-[#B58A4A] ${sizes[size] || sizes.md} ${className}`}
      aria-label="Loading"
    />
  );
}

export function PageLoader({ message = 'Loading workspace...' }) {
  return (
    <div className="min-h-screen bg-[#F1EEE7] flex flex-col items-center justify-center p-6">
      <div className="bg-[#FFFFFF] border border-[#DED9CE] rounded-xl shadow-elevated px-10 py-8 flex flex-col items-center text-center max-w-sm w-full">
        <BrandLogo to="" size="md" showSubtitle={false} className="mb-5" />
        <div className="w-10 h-10 rounded-full border-2 border-[#DED9CE] border-t-[#B58A4A] animate-spin mb-4" />
        <p className="text-sm font-semibold text-[#263238]">{message}</p>
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#EAE6DD] ${className}`}
      aria-hidden="true"
    />
  );
}

export function Card({
  children,
  className = '',
  hoverable = false,
  padding = 'p-6',
  variant = 'default',
}) {
  const surfaceStyles = {
    default: 'bg-[#FFFFFF] border border-[#DED9CE] shadow-architectural',
    navy: 'bg-[#263238] text-[#F8F6F1] border border-[#37464E] shadow-elevated',
    charcoal: 'bg-[#263238] text-[#F8F6F1] border border-[#37464E] shadow-elevated',
    subtle: 'bg-[#EAE6DD] border border-[#DED9CE]',
    cream: 'bg-[#F8F6F1] border border-[#DED9CE] shadow-architectural',
    gold: 'bg-[#F8F6F1] border border-[#B58A4A]/45 shadow-architectural',
  };

  return (
    <div
      className={`rounded-xl transition-all duration-200 ${
        surfaceStyles[variant] || surfaceStyles.default
      } ${
        hoverable ? 'hover:-translate-y-0.5 hover:shadow-elevated hover:border-[#B58A4A]' : ''
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

const TONE_CLASSES = {
  navy: 'bg-[#263238] text-[#F8F6F1] border-[#263238]',
  charcoal: 'bg-[#263238] text-[#F8F6F1] border-[#263238]',
  gold: 'bg-[#FAF6EF] text-[#9F773D] border-[#DED9CE]',
  success: 'bg-[#EDF3F1] text-[#315B50] border-[#B8D1C9]',
  warning: 'bg-[#FAF6EC] text-[#9A7730] border-[#E9D6A9]',
  error: 'bg-[#FBF0F0] text-[#C65353] border-[#ECC0C0]',
  neutral: 'bg-[#EAE6DD] text-[#263238] border-[#DED9CE]',
};

export function Badge({ children, tone = 'neutral', dot = false, className = '' }) {
  const dotColors = {
    navy: 'bg-[#B58A4A]',
    charcoal: 'bg-[#B58A4A]',
    gold: 'bg-[#B58A4A]',
    success: 'bg-[#315B50]',
    warning: 'bg-[#C49A45]',
    error: 'bg-[#C65353]',
    neutral: 'bg-[#737373]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      } ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full ${dotColors[tone] || dotColors.neutral}`}
        />
      )}
      {children}
    </span>
  );
}

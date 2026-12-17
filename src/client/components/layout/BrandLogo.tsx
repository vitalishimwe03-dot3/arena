// PeaceAI brand mark — peace sign with AI spark center, in the app's emerald accent.
interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  const sizes = { sm: 'h-6 w-6', md: 'h-8 w-8', lg: 'h-11 w-11' };
  return (
    <svg
      className={[sizes[size], className].filter(Boolean).join(' ')}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="PeaceAI"
      role="img"
    >
      <defs>
        <linearGradient id="weave" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#34d399"/>
          <stop offset=".5" stop-color="#10a37f"/>
          <stop offset="1" stop-color="#064e3b"/>
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="var(--bg-soft)"/>
      <rect width="31" height="31" rx="8.5" x=".5" y=".5" fill="none" stroke="url(#weave)" stroke-opacity=".55"/>
      <circle cx="16" cy="16" r="10.5" fill="#10a37f" fill-opacity=".08"/>
      <path d="M16 11.6V20.5" stroke="url(#weave)" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M16 16 10.3 21.8" stroke="url(#weave)" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M16 16 21.8 21.8" stroke="url(#weave)" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M16 13.8V18.3M13.8 16H18.3" stroke="#34d399" strokeWidth="1.4" strokeLinecap="round"/>
      <circle cx="16" cy="16" r=".9" fill="#34d399"/>
    </svg>
  );
}
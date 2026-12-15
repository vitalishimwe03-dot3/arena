// PeaceAI brand mark — original geometric emblem in the accent color.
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
      aria-label="PeaceAi"
      role="img"
    >
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M10 22V10.5c0-.8.7-1.5 1.5-1.5H18a5.5 5.5 0 0 1 0 11h-4.5"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21.5" cy="21.5" r="2.2" fill="#fff" />
    </svg>
  );
}
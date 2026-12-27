interface LantennLogoProps {
  variant: 'white' | 'black';
  className?: string;
}

export function LantennLogo({ variant, className = 'h-6 w-auto' }: LantennLogoProps) {
  const src =
    variant === 'white'
      ? '/assets/lantenn-logo-white.png'
      : '/assets/lantenn-logo-black.png';

  return (
    <img
      src={src}
      alt="Lantenn"
      referrerPolicy="no-referrer"
      className={`block select-none object-contain ${className}`}
      draggable={false}
    />
  );
}

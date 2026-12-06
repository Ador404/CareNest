import { useState } from 'react';

interface AvatarProps {
  src?: string;
  alt: string;
  initials: string;
  sizeClass?: string;
  fallbackTone?: 'accent' | 'primary';
}

export function Avatar({
  src,
  alt,
  initials,
  sizeClass = 'w-11 h-11',
  fallbackTone = 'accent',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-outline-variant shrink-0`}
      />
    );
  }

  const toneClass =
    fallbackTone === 'primary'
      ? 'bg-primary-container text-on-primary-container'
      : 'bg-accent text-on-accent';

  return (
    <span
      aria-label={alt}
      className={`${sizeClass} rounded-full ${toneClass} font-label text-label-md flex items-center justify-center shrink-0 border border-outline-variant`}
    >
      {initials}
    </span>
  );
}

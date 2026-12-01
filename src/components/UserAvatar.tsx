import React, { useEffect, useState } from 'react';
import { User as UserIcon } from 'lucide-react';

interface UserAvatarProps {
  src?: string;
  alt?: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Displays a user's uploaded photo avatar.
 * When no photo has been uploaded (empty string) or if loading fails,
 * renders a clean blank/empty avatar placeholder (no stock photo fallback).
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  alt = 'Avatar',
  className = 'w-9 h-9 rounded-xl',
  iconClassName = 'w-4 h-4',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const cleanSrc = (src || '').trim();

  if (!cleanSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-400 dark:text-slate-500 flex items-center justify-center shrink-0 overflow-hidden select-none`}
      >
        <UserIcon className={iconClassName} />
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      onError={() => setHasError(true)}
      className={`${className} object-cover shrink-0`}
    />
  );
};

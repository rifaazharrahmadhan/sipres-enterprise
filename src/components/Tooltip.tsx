import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface TooltipProps {
  content: string;
  title?: string;
  children?: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  title,
  children,
  position = 'top',
  className = '',
}) => {
  const [isVisible, setIsVisible] = useState(false);

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {children ? (
        children
      ) : (
        <button
          type="button"
          aria-label={title || 'Informasi bantuan'}
          className="inline-flex items-center justify-center p-0.5 ml-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors focus:outline-hidden"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      )}

      {isVisible && (
        <div
          role="tooltip"
          className={`absolute z-50 w-64 p-3 bg-slate-900/95 dark:bg-slate-800/95 text-white text-xs rounded-xl shadow-xl backdrop-blur-md border border-slate-700/60 transition-all duration-200 pointer-events-none animate-in fade-in zoom-in-95 ${positionClasses[position]}`}
        >
          {title && (
            <p className="font-bold text-[11px] text-amber-400 mb-1 flex items-center gap-1">
              <span>ℹ️</span> {title}
            </p>
          )}
          <p className="text-[11px] text-slate-200 leading-relaxed">{content}</p>
        </div>
      )}
    </span>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ExportFormat } from '../utils/exportUtils';

interface ExportDropdownButtonProps {
  onSelectFormat: (format: ExportFormat) => void;
  label?: string;
  variant?: 'light' | 'dark';
  buttonClassName?: string;
}

export const ExportDropdownButton: React.FC<ExportDropdownButtonProps> = ({
  onSelectFormat,
  label = 'Ekspor Data',
  variant = 'light',
  buttonClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const defaultButtonStyle =
    variant === 'dark'
      ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-colors shadow-2xs cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-2xs transition-colors cursor-pointer';

  const handleChoose = (format: ExportFormat) => {
    setIsOpen(false);
    onSelectFormat(format);
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={buttonClassName || defaultButtonStyle}
      >
        <Download
          className={`w-4 h-4 ${
            variant === 'dark'
              ? 'text-emerald-400'
              : 'text-emerald-600 dark:text-emerald-400'
          }`}
        />
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Pilih Format Ekspor
            </p>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoose('pdf')}
            className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <p className="font-bold leading-tight">PDF (.pdf)</p>
              <p className="text-[10px] text-slate-400 font-normal">Dokumen siap cetak</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoose('word')}
            className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <p className="font-bold leading-tight">Word (.doc)</p>
              <p className="text-[10px] text-slate-400 font-normal">Microsoft Word</p>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleChoose('excel')}
            className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <div>
              <p className="font-bold leading-tight">Excel (.xls)</p>
              <p className="text-[10px] text-slate-400 font-normal">Microsoft Excel</p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};

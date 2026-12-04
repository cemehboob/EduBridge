import React, { useState, useRef, useEffect } from 'react';
import { History } from 'lucide-react';

interface PredictiveFieldInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  placeholder?: string;
  className?: string;
}

/**
 * Google-search-style predictive type-ahead autocomplete input backed by historical database values.
 */
export const PredictiveFieldInput: React.FC<PredictiveFieldInputProps> = ({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  className = ''
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const q = value.trim().toLowerCase();
  const ranked = suggestions
    .filter((item) => {
      const low = item.toLowerCase();
      if (!q) return true;
      return low.includes(q) && low !== q;
    })
    .sort((a, b) => {
      if (!q) return 0;
      const aStarts = a.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    })
    .slice(0, 8);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || ranked.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % ranked.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev <= 0 ? ranked.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightIdx >= 0 && ranked[highlightIdx]) {
      e.preventDefault();
      onChange(ranked[highlightIdx]);
      setOpen(false);
      setHighlightIdx(-1);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="font-bold text-slate-700 block mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onFocus={() => {
          setOpen(true);
          setHighlightIdx(-1);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHighlightIdx(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full px-3 py-2 rounded-xl border border-slate-300 ${className}`}
      />
      {open && ranked.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white rounded-xl border border-slate-200 shadow-lg max-h-48 overflow-y-auto py-1">
          {ranked.map((item, idx) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                setOpen(false);
                setHighlightIdx(-1);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-2 cursor-pointer ${
                idx === highlightIdx ? 'bg-indigo-50 text-indigo-800 font-bold' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <History className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{item}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

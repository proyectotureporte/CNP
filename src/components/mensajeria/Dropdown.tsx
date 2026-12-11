'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import s from './mensajeria.module.css';
import { SearchIcon } from './icons';

interface DropdownProps {
  /** Dibuja el disparador; `open` indica si el menú está abierto. */
  trigger: (open: boolean, toggle: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  minWidth?: number;
  /** Muestra una barra de búsqueda y entrega el texto al hijo que la use. */
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  wrapStyle?: CSSProperties;
  disabled?: boolean;
}

export function Dropdown({ trigger, children, align = 'left', minWidth = 220, onSearch, searchPlaceholder = 'Buscar…', wrapStyle, disabled }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0, ...wrapStyle }}>
      {trigger(open, () => { if (!disabled) setOpen((o) => !o); })}
      {open && (
        <div className={s.menu} style={{ top: 'calc(100% + 6px)', [align === 'right' ? 'right' : 'left']: 0, minWidth }}>
          {onSearch && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px 8px' }}>
              <SearchIcon size={16} color="var(--color-text-tertiary-3)" />
              <input
                autoFocus
                placeholder={searchPlaceholder}
                onChange={(e) => onSearch(e.target.value)}
                style={{ border: 0, outline: 0, width: '100%', fontSize: 13, background: 'transparent' }}
              />
            </div>
          )}
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

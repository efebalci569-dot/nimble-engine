'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Check, ChevronRight } from 'lucide-react';

export type MenuItem = {
  label: string;
  shortcut?: string;
  action?: () => void;
  divider?: boolean;
  disabled?: boolean;
  checked?: boolean;
  children?: MenuItem[];
} | {
  divider: true;
  label?: string;
};

interface MenuBarProps {
  menus: Record<string, MenuItem[]>;
}

const popover = 'bg-panel-header border border-border-light/70 rounded-lg shadow-[0_12px_32px_rgba(0,0,0,0.45)] py-1 z-50';

export default function MenuBar({ menus }: MenuBarProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setOpenMenu(null), []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) closeMenu(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [closeMenu]);

  const renderItems = (items: MenuItem[]) => items.map((item, i) => {
    if ('divider' in item && item.divider) return <div key={i} className="h-px bg-border my-1 mx-2" role="separator" />;

    if ('children' in item && item.children) {
      return (
        <div key={i} className="relative group/sub">
          <div className="mx-1 flex items-center gap-2 px-2 h-7 rounded-md text-[12px] text-text-secondary group-hover/sub:bg-surface-hover group-hover/sub:text-text-primary cursor-default">
            <span className="w-3.5" />
            <span className="flex-1">{item.label}</span>
            <ChevronRight size={13} className="text-text-muted" />
          </div>
          <div className={`hidden group-hover/sub:block absolute left-full -top-1 min-w-[200px] ${popover}`}>
            {renderItems(item.children)}
          </div>
        </div>
      );
    }

    const disabled = 'disabled' in item && item.disabled;
    return (
      <button key={i} type="button" role="menuitem" disabled={disabled}
        className="mx-1 w-[calc(100%-8px)] flex items-center gap-2 px-2 h-7 rounded-md text-left text-[12px] text-text-secondary enabled:hover:bg-accent enabled:hover:text-white disabled:text-text-muted/60 cursor-pointer disabled:cursor-default group/item"
        onClick={() => { if (!disabled && 'action' in item && item.action) { item.action(); closeMenu(); } }}>
        <span className="w-3.5 flex-shrink-0">{'checked' in item && item.checked && <Check size={13} strokeWidth={2.5} />}</span>
        <span className="flex-1 truncate">{item.label}</span>
        {'shortcut' in item && item.shortcut && <kbd className="font-sans text-[11px] text-text-muted group-hover/item:text-white/75">{item.shortcut}</kbd>}
      </button>
    );
  });

  return (
    <div ref={menuRef} className="flex items-center" role="menubar">
      {Object.entries(menus).map(([name, items]) => (
        <div key={name} className="relative">
          <button type="button"
            className={`h-7 px-2.5 rounded-md text-[12px] cursor-pointer transition-colors ${openMenu === name ? 'bg-surface-hover text-text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}
            onClick={() => setOpenMenu(openMenu === name ? null : name)}
            onMouseEnter={() => { if (openMenu) setOpenMenu(name); }}
            aria-haspopup="menu" aria-expanded={openMenu === name}>
            {name}
          </button>
          {openMenu === name && (
            <div role="menu" className={`absolute left-0 top-[calc(100%+4px)] min-w-[240px] ${popover}`}>
              {renderItems(items)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

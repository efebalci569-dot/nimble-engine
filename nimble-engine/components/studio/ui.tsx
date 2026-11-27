'use client';

// Stüdyo bölümlerinin paylaştığı küçük arayüz parçaları
import type { ReactNode } from 'react';

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-text-secondary font-medium">{title}</span>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function Swatches({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {colors.map(c => (
        <button key={c} onClick={() => onChange(c)} title={c} aria-label={`Renk ${c}`}
          className={`w-6 h-6 rounded-sm cursor-pointer border ${value.toLowerCase() === c.toLowerCase() ? 'border-white ring-2 ring-accent' : 'border-black/40'}`}
          style={{ background: c }} />
      ))}
      <label className="w-6 h-6 rounded-sm border border-dashed border-border flex items-center justify-center cursor-pointer text-[10px] text-text-muted relative overflow-hidden" title="Özel renk">
        +
        <input type="color" value={value.startsWith('#') ? value : '#ffffff'} onChange={e => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
      </label>
    </div>
  );
}

export function Choice<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(o => (
        <button key={o.id} onClick={() => onChange(o.id)}
          className={`h-7 px-2.5 rounded text-[11px] cursor-pointer border transition-colors ${value === o.id ? 'bg-accent/20 border-accent text-text-primary' : 'bg-surface border-border text-text-secondary hover:bg-surface-hover'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ToolButton({ active, onClick, title, children }: { active?: boolean; onClick: () => void; title: string; children: ReactNode }) {
  return (
    <button onClick={onClick} title={title} aria-label={title} aria-pressed={active}
      className={`w-9 h-9 rounded text-[14px] cursor-pointer flex items-center justify-center ${active ? 'bg-accent text-white' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'}`}>
      {children}
    </button>
  );
}

export const inputCls = 'h-7 bg-input border border-border rounded px-2 text-[12px] text-text-primary outline-none focus:border-accent';
export const btnPrimary = 'h-8 px-3 rounded bg-accent text-white text-[12px] font-medium cursor-pointer hover:bg-accent-hover disabled:opacity-40 disabled:cursor-default';
export const btnSecondary = 'h-8 px-3 rounded bg-surface border border-border text-[12px] text-text-secondary cursor-pointer hover:bg-surface-hover hover:text-text-primary disabled:opacity-40';

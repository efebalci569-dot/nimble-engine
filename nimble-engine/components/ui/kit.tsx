'use client';

// ══════════════════════════════════════════════════════════════
//  Editörün ortak arayüz parçaları. Tüm paneller aynı başlık, düğme ve sekme
//  yapısını kullanır; böylece editör tek bir el çıkmış gibi görünür.
// ══════════════════════════════════════════════════════════════
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

/** Panel kutusu: köşeleri yuvarlatılmış, panel arası boşluklarla ayrılan döşeme */
export function Panel({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={cx('bg-panel rounded-[var(--radius-panel)] overflow-hidden flex flex-col min-h-0 min-w-0', className)} style={style}>
      {children}
    </section>
  );
}

export function PanelHeader({ icon: Icon, title, children, className }: { icon?: LucideIcon; title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cx('h-[34px] flex items-center gap-2 px-3 border-b border-border flex-shrink-0', className)}>
      {Icon && <Icon size={14} strokeWidth={2} className="text-text-muted flex-shrink-0" />}
      <h2 className="text-[12px] font-semibold text-text-primary truncate m-0">{title}</h2>
      {children && <div className="ml-auto flex items-center gap-0.5">{children}</div>}
    </header>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; active?: boolean; size?: 'sm' | 'md'; tone?: 'default' | 'danger' };

/** Yalnızca ikonlu düğme; erişilebilir ad ve araç ipucu zorunlu */
export function IconButton({ icon: Icon, label, active, size = 'sm', tone = 'default', className, ...rest }: IconButtonProps) {
  const dim = size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active}
      className={cx(
        dim, 'inline-flex items-center justify-center rounded-md cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default',
        active ? 'bg-accent text-white' : tone === 'danger' ? 'text-text-muted hover:text-error hover:bg-error/10' : 'text-text-muted hover:text-text-primary hover:bg-surface-hover',
        className,
      )} {...rest}>
      <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} />
    </button>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; variant?: 'primary' | 'secondary' | 'ghost' | 'play' | 'danger'; size?: 'sm' | 'md' };

export function Button({ icon: Icon, variant = 'secondary', size = 'md', className, children, ...rest }: ButtonProps) {
  const v = {
    primary: 'bg-accent text-white hover:bg-accent-hover',
    secondary: 'bg-surface text-text-primary border border-border-light/60 hover:bg-surface-hover',
    ghost: 'text-text-secondary hover:text-text-primary hover:bg-surface-hover',
    play: 'bg-gold text-[#241f45] hover:brightness-110 font-semibold',
    danger: 'bg-error/15 text-error hover:bg-error/25',
  }[variant];
  const s = size === 'sm' ? 'h-7 px-2.5 text-[12px] gap-1.5' : 'h-8 px-3 text-[12px] gap-2';
  return (
    <button type="button" className={cx('inline-flex items-center justify-center rounded-md font-medium cursor-pointer transition-[background,filter] disabled:opacity-40 disabled:cursor-default whitespace-nowrap', s, v, className)} {...rest}>
      {Icon && <Icon size={14} strokeWidth={2.2} />}
      {children}
    </button>
  );
}

/** Sekme şeridi (alt dock, Stüdyo) */
export function Tabs<T extends string>({ tabs, value, onChange, className }: {
  tabs: { id: T; label: string; icon?: LucideIcon; badge?: ReactNode }[];
  value: T; onChange: (id: T) => void; className?: string;
}) {
  return (
    <div role="tablist" className={cx('flex items-stretch gap-0.5 h-full', className)}>
      {tabs.map(t => {
        const on = t.id === value;
        const Icon = t.icon;
        return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)}
            className={cx('relative px-3 flex items-center gap-1.5 text-[12px] cursor-pointer transition-colors whitespace-nowrap',
              on ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary')}>
            {Icon && <Icon size={14} strokeWidth={2} className={on ? 'text-accent' : ''} />}
            {t.label}
            {t.badge}
            {on && <span className="absolute left-2 right-2 bottom-0 h-[2px] rounded-full bg-accent" />}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2 min-h-[26px]" title={hint}>
      <span className="text-[12px] text-text-secondary truncate">{label}</span>
      <div className="min-w-0">{children}</div>
    </label>
  );
}

export const inputBase = 'h-[26px] w-full bg-input border border-border rounded-md px-2 text-[12px] text-text-primary outline-none focus:border-accent transition-colors';

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-6">
      <Icon size={22} strokeWidth={1.6} className="text-text-muted" />
      <div className="text-[12px] text-text-secondary font-medium">{title}</div>
      {text && <div className="text-[11px] text-text-muted max-w-[34ch]">{text}</div>}
      {action}
    </div>
  );
}

'use client';

import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { LuChevronRight, LuEllipsis } from 'react-icons/lu';
import { isNavActive, navHref, navItems } from '@/utils/navItems';

export type Crumb = { label: string; href?: string };

type Registered = { id: number; items: Crumb[] };

const BreadcrumbContext = createContext<{
  current: Registered | null;
  setCurrent: React.Dispatch<React.SetStateAction<Registered | null>>;
} | null>(null);

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Registered | null>(null);
  return <BreadcrumbContext.Provider value={{ current, setCurrent }}>{children}</BreadcrumbContext.Provider>;
}

let nextId = 0;

export function useRegisterBreadcrumbs(items: Crumb[]) {
  const ctx = useContext(BreadcrumbContext);
  const setCurrent = ctx?.setCurrent;
  const key = JSON.stringify(items);

  useLayoutEffect(() => {
    if (!setCurrent) return;
    const id = ++nextId;
    setCurrent({ id, items: JSON.parse(key) });
    return () => setCurrent((c) => (c?.id === id ? null : c));
  }, [key, setCurrent]);
}

export function useBreadcrumbs(): Crumb[] {
  const ctx = useContext(BreadcrumbContext);
  const pathname = usePathname();
  const { siteId } = useParams<{ siteId?: string }>();

  if (ctx?.current) return ctx.current.items;
  if (!siteId) return [];

  const section = navItems.find(({ slug }) => isNavActive(pathname, navHref(siteId, slug), slug));
  return section ? [{ label: section.label, href: navHref(siteId, section.slug) }] : [];
}

const trim = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

function useCrumbIcon() {
  const pathname = usePathname();
  const { siteId } = useParams<{ siteId?: string }>();

  return (crumb: Crumb) => {
    if (!siteId) return null;
    const target = trim(crumb.href ?? pathname);
    return navItems.find(({ slug }) => navHref(siteId, slug) === target)?.icon ?? null;
  };
}

const MAX_VISIBLE = 3;

export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  const iconFor = useCrumbIcon();

  if (items.length === 0) return null;

  // Long trails keep the first crumb and the last MAX_VISIBLE - 1, the rest go into the "..." menu
  const tail = Math.max(1, MAX_VISIBLE - 1);
  const collapsed = items.length > MAX_VISIBLE && items.length - tail > 1;
  const hidden = collapsed ? items.slice(1, items.length - tail) : [];
  const visible = collapsed ? [items[0], ...items.slice(-tail)] : items;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-sm">
      {visible.map((crumb, i) => {
        const isLast = i === visible.length - 1;
        const Icon = iconFor(crumb);

        return (
          <Fragment key={`${crumb.href ?? 'current'}-${i}`}>
            {i > 0 && <LuChevronRight className="h-3.5 w-3.5 shrink-0 text-text-color-3" />}
            {collapsed && i === 1 && (
              <>
                <HiddenCrumbs items={hidden} />
                <LuChevronRight className="h-3.5 w-3.5 shrink-0 text-text-color-3" />
              </>
            )}

            {isLast || !crumb.href ? (
              <span aria-current={isLast ? 'page' : undefined} className={`flex items-center gap-1.5 min-w-0 ${isLast ? 'text-text-color font-medium' : 'text-text-color-3'}`}>
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span className="truncate">{crumb.label}</span>
              </span>
            ) : (
              <Link href={crumb.href} className="flex items-center gap-1.5 min-w-0 max-w-48 text-text-color-3 hover:text-text-color transition">
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span className="truncate">{crumb.label}</span>
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

function HiddenCrumbs({ items }: { items: Crumb[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Mostrar caminho completo"
        aria-expanded={open}
        className="flex items-center rounded-md px-1 py-0.5 text-text-color-3 hover:text-text-color hover:bg-hover-glass transition cursor-pointer"
      >
        <LuEllipsis className="h-4 w-4" />
      </button>

      <div className={`absolute z-60 left-0 top-full mt-2 w-48 flex flex-col gap-0.5 rounded-md bg-bg-color shadow-md border border-border-color p-1 transition-[opacity,scale,visibility] origin-top-left ${open ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none invisible'}`}>
        {items.map((crumb, i) => (
          crumb.href ? (
            <Link key={`${crumb.href}-${i}`} href={crumb.href} onClick={() => setOpen(false)} className="block truncate text-sm px-2 py-1.5 rounded-md hover:bg-hover-color transition">
              {crumb.label}
            </Link>
          ) : (
            <span key={`current-${i}`} className="block truncate text-sm px-2 py-1.5 text-text-color-3">{crumb.label}</span>
          )
        ))}
      </div>
    </div>
  );
}

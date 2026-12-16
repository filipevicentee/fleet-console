'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuChevronLeft } from "react-icons/lu";
import Breadcrumbs, { useRegisterBreadcrumbs, type Crumb } from "./Breadcrumbs";

interface Breadcrumb {
  label: string;
  href: string;
}

interface PageTitleBreadcrumbsProps {
  title: string;
  breadcrumbs?: Breadcrumb[];
}

function parentHref(pathname: string, breadcrumbs: Breadcrumb[]) {
  if (breadcrumbs.length > 0) return breadcrumbs[breadcrumbs.length - 1].href;
  if (pathname === "/") return null;
  const parent = pathname.replace(/\/+$/, "").split("/").slice(0, -1).join("/") || "/";
  return parent === "/site" ? "/" : parent;
}

export default function PageTitleBreadcrumbs({ title, breadcrumbs = [] }: PageTitleBreadcrumbsProps) {
  const pathname = usePathname();
  const items: Crumb[] = [...breadcrumbs, { label: title }];
  const backHref = parentHref(pathname, breadcrumbs);

  useRegisterBreadcrumbs(items);

  return (
    <>
      <div className="hidden sm:flex md:hidden">
        <Breadcrumbs items={items} />
      </div>

      <div className="flex sm:hidden items-center gap-4 min-w-0">
        {backHref && (
          <Link href={backHref} aria-label="Voltar" className="p-1 rounded-md bg-bg-color hover:bg-hover-color transition border border-border-color cursor-pointer">
            <LuChevronLeft className="h-5 w-5 text-text-color" />
          </Link>
        )}
        <h1 className="text-lg font-semibold text-text-color truncate">{title}</h1>
      </div>
    </>
  );
}

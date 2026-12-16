'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  IndianRupee,
  TrendingUp,
  UserRound,
  Users,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: CalendarCheck },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/money', label: 'Money', icon: IndianRupee },
  { href: '/costs', label: 'Costs', icon: TrendingUp },
  { href: '/account', label: 'Account', icon: UserRound },
] as const;

export function MobileNavigation() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors ${
              active
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

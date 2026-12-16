'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  LogOut,
  TrendingUp,
  UserRound,
  Users,
} from 'lucide-react';
import { signOut } from 'next-auth/react';
import { useState } from 'react';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: CalendarCheck },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/money', label: 'Money', icon: IndianRupee },
  { href: '/costs', label: 'Costs', icon: TrendingUp },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Desktop navigation"
      className={`hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col md:border-r md:border-stone-200 md:bg-white md:transition-all md:duration-200 ${
        collapsed ? 'md:w-20' : 'md:w-64'
      }`}
    >
      <div
        className={`flex h-16 items-center border-b border-stone-200 px-4 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <Link
          href="/today"
          className="flex items-center gap-3 overflow-hidden"
          title="Milkid Manager"
        >
          <img
            src="/milkid-logo.jpg"
            alt="Milkid logo"
            className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-stone-200"
          />
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
                Milkid
              </span>
              <span className="block truncate text-[11px] font-medium text-slate-500">
                Dairy Manager
              </span>
            </div>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse sidebar"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-stone-100 hover:text-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-stone-100 py-2">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-stone-100 hover:text-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-1.5 p-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
              } ${
                active
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-stone-200 p-3">
        <Link
          href="/account"
          aria-current={pathname === '/account' ? 'page' : undefined}
          title={collapsed ? 'Account security' : undefined}
          className={`mb-1 flex w-full items-center rounded-xl py-2.5 text-sm font-semibold transition-colors ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
          } ${
            pathname === '/account'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
          }`}
        >
          <UserRound className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Account security</span>}
        </Link>
        <button
          type="button"
          title={collapsed ? 'Sign out' : undefined}
          onClick={() => signOut({ callbackUrl: '/login' })}
          className={`flex w-full items-center rounded-xl py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
          }`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}

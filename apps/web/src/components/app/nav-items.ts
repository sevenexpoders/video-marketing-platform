import {
  CreditCard,
  FolderOpen,
  LayoutDashboard,
  type LucideIcon,
  Palette,
  Activity,
  ListChecks,
  UserRound,
  Users,
} from 'lucide-react';

export type AppArea = 'customer' | 'admin';

/**
 * One sidebar entry. Without `href` it is a section that does not exist yet:
 * shown greyed out with a "Soon" chip, and never a link.
 */
export interface AppNavItem {
  label: string;
  icon: LucideIcon;
  href?: string;
  /** Matches only this exact path, not the pages below it. */
  exact?: boolean;
}

export const CUSTOMER_NAV: readonly AppNavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard, exact: true },
  { label: 'Projects', href: '/dashboard/projects', icon: FolderOpen },
  { label: 'Brand kit', icon: Palette },
  { label: 'Credits', icon: CreditCard },
  { label: 'Account', href: '/dashboard/account', icon: UserRound },
];

export const ADMIN_NAV: readonly AppNavItem[] = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Users', icon: Users },
  { label: 'Jobs', icon: ListChecks },
  { label: 'System status', href: '/status', icon: Activity },
];

export const APP_AREAS: Record<
  AppArea,
  { label: string; home: string; nav: readonly AppNavItem[] }
> = {
  customer: { label: 'Dashboard', home: '/dashboard', nav: CUSTOMER_NAV },
  admin: { label: 'Admin', home: '/admin', nav: ADMIN_NAV },
};

/** Whether `item` is the page at `pathname` (or, unless exact, a page below it). */
export function isNavItemActive(item: AppNavItem, pathname: string | null): boolean {
  if (!item.href || !pathname) return false;
  if (pathname === item.href) return true;
  return !item.exact && pathname.startsWith(`${item.href}/`);
}

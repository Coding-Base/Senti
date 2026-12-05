import type { Metadata } from 'next';
import DashboardLayoutClient from './DashboardLayoutClient';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    template: '%s | Senti',
    default: 'Dashboard',
  },
  robots: NOINDEX_ROBOTS,
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayoutClient>{children}</DashboardLayoutClient>;
}

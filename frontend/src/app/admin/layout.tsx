import type { Metadata } from 'next';
import AdminLayoutClient from './AdminLayoutClient';
import { NOINDEX_ROBOTS } from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    template: '%s | Senti Admin',
    default: 'Admin',
  },
  robots: NOINDEX_ROBOTS,
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}

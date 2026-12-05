import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/pricing', '/docs', '/privacy'],
        disallow: [
          '/admin',
          '/admin/',
          '/dashboard',
          '/dashboard/',
          '/campaigns',
          '/campaigns/',
          '/influencers',
          '/influencers/',
          '/analytics',
          '/analytics/',
          '/billing',
          '/billing/',
          '/reports',
          '/reports/',
          '/settings',
          '/settings/',
          '/profile',
          '/profile/',
          '/login',
          '/register',
          '/verify-email',
          '/invite',
          '/invite/',
          '/onboarding',
          '/api',
          '/api/',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

import type { Metadata } from 'next';
import PrivacyPageClient from './PrivacyPageClient';
import { buildPageMetadata, getSiteUrl, serializeJsonLd, SITE_CONFIG } from '@/lib/seo';

const siteUrl = getSiteUrl();

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'Learn how Senti Inc. collects, processes, isolates, and protects workspace, billing, and public social media analytics data in compliance with GDPR and NDPR.',
  path: '/privacy',
  keywords: [
    'Senti privacy policy',
    'NDPR compliance',
    'GDPR influencer analytics',
    'data protection',
  ],
});

const privacyJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: `Privacy Policy | ${SITE_CONFIG.name}`,
  description:
    'Privacy Policy for Senti Inc. detailing data collection, processing, isolation, retention, and user rights.',
  url: `${siteUrl}/privacy`,
  isPartOf: {
    '@id': `${siteUrl}/#website`,
  },
};

export default function PrivacyPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(privacyJsonLd) }}
      />
      <PrivacyPageClient />
    </>
  );
}

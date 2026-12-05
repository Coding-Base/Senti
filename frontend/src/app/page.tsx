import type { Metadata } from 'next';
import HomePageClient from './HomePageClient';
import { FAQ_ITEMS } from '@/data/faqs';
import { buildPageMetadata, getSiteUrl, serializeJsonLd, SITE_CONFIG } from '@/lib/seo';

const siteUrl = getSiteUrl();

export const metadata: Metadata = buildPageMetadata({
  title: { absolute: SITE_CONFIG.defaultTitle },
  ogTitle: SITE_CONFIG.defaultTitle,
  description: SITE_CONFIG.description,
  path: '/',
  keywords: [...SITE_CONFIG.keywords],
});

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: SITE_CONFIG.name,
      legalName: SITE_CONFIG.legalName,
      url: siteUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/opengraph-image`,
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: siteUrl,
      name: SITE_CONFIG.name,
      description: SITE_CONFIG.description,
      publisher: {
        '@id': `${siteUrl}/#organization`,
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${siteUrl}/#software`,
      name: SITE_CONFIG.name,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: siteUrl,
      description: SITE_CONFIG.description,
      publisher: {
        '@id': `${siteUrl}/#organization`,
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        description: 'Start free with 50 credits on email verification.',
      },
      featureList: [
        'Dialect-aware audience sentiment analysis',
        'Creator vetting and authenticity verification',
        'Campaign execution and comment intelligence',
        'Multi-platform support for Instagram, TikTok, YouTube, and X',
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
      <HomePageClient />
    </>
  );
}

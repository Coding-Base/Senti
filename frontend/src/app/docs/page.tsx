import type { Metadata } from 'next';
import DocsPageClient from './DocsPageClient';
import { buildPageMetadata, getSiteUrl, serializeJsonLd, SITE_CONFIG } from '@/lib/seo';

const siteUrl = getSiteUrl();

export const metadata: Metadata = buildPageMetadata({
  title: 'Documentation & Metrics Guide',
  description:
    'Analytical reference and user guide for Senti: Senti Score, Authenticity scoring, dialect sentiment NLP, CPM/CPE efficiency metrics, campaign workflows, and credits.',
  path: '/docs',
  keywords: [
    'Senti documentation',
    'Senti Score methodology',
    'influencer authenticity score',
    'sentiment analysis guide',
    'CPM CPE influencer metrics',
  ],
});

const docsJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'TechArticle',
  headline: `Documentation & Metrics Guide | ${SITE_CONFIG.name}`,
  description:
    'Analytical reference and user guide for Senti metrics, campaign lifecycle, creator intelligence, and workspace credits.',
  url: `${siteUrl}/docs`,
  mainEntityOfPage: {
    '@type': 'WebPage',
    '@id': `${siteUrl}/docs`,
  },
  author: {
    '@id': `${siteUrl}/#organization`,
  },
  publisher: {
    '@id': `${siteUrl}/#organization`,
  },
  isPartOf: {
    '@id': `${siteUrl}/#website`,
  },
};

export default function DocsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(docsJsonLd) }}
      />
      <DocsPageClient />
    </>
  );
}

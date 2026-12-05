import type { Metadata } from 'next';
import PricingPageClient from './PricingPageClient';
import { buildPageMetadata, getSiteUrl, serializeJsonLd, SITE_CONFIG } from '@/lib/seo';

const siteUrl = getSiteUrl();

export const metadata: Metadata = buildPageMetadata({
  title: 'Pricing & Credit Top-Ups',
  description:
    'Transparent plans and flexible credit top-ups for brands and agencies running creator sentiment and campaign intelligence on Senti.',
  path: '/pricing',
  keywords: [
    'Senti pricing',
    'influencer analytics pricing',
    'sentiment analysis plans',
    'creator intelligence credits',
  ],
});

const pricingJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: `Pricing & Credit Top-Ups | ${SITE_CONFIG.name}`,
  description:
    'Transparent plans and flexible credit top-ups for brands and agencies running creator sentiment and campaign intelligence on Senti.',
  url: `${siteUrl}/pricing`,
  isPartOf: {
    '@id': `${siteUrl}/#website`,
  },
};

export default function PublicPricingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(pricingJsonLd) }}
      />
      <PricingPageClient />
    </>
  );
}

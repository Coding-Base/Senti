import type { Metadata } from 'next';

const FALLBACK_SITE_URL = 'https://senti.ai';

/**
 * Returns the normalized canonical site URL from NEXT_PUBLIC_SITE_URL,
 * falling back to https://senti.ai if unset or invalid.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return FALLBACK_SITE_URL;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return FALLBACK_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SITE_CONFIG = {
  name: 'Senti',
  legalName: 'Senti Inc.',
  defaultTitle: 'Senti — Where Influence Becomes Intelligence',
  titleTemplate: '%s | Senti',
  description:
    'The influencer intelligence platform. We help brands and agencies replace vanity metrics with verifiable audience sentiment — read in every dialect, in real time.',
  keywords: [
    'influencer intelligence',
    'audience sentiment analysis',
    'creator analytics',
    'influencer vetting',
    'dialect NLP',
    'social media sentiment',
    'campaign attribution',
    'Senti',
  ],
  locale: 'en_US',
  ogImagePath: '/opengraph-image',
  twitterImagePath: '/twitter-image',
} as const;

export const NOINDEX_ROBOTS: Metadata['robots'] = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export const INDEX_ROBOTS: Metadata['robots'] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
    'max-snippet': -1,
    'max-video-preview': -1,
  },
};

/**
 * Safely serializes JSON-LD data for embedding in a <script type="application/ld+json"> tag.
 * Escapes HTML-significant characters to prevent script-breakout XSS.
 */
export function serializeJsonLd(data: unknown): string {
  const json = JSON.stringify(data) ?? 'null';
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

interface BuildPageMetadataOptions {
  title: Metadata['title'];
  ogTitle?: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
}

/**
 * Builds consistent Next.js Metadata for public or private pages.
 */
export function buildPageMetadata({
  title,
  ogTitle,
  description,
  path,
  keywords,
  noIndex = false,
}: BuildPageMetadataOptions): Metadata {
  const siteUrl = getSiteUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const canonicalUrl = `${siteUrl}${normalizedPath === '/' ? '' : normalizedPath}`;
  const resolvedOgTitle =
    ogTitle ?? (typeof title === 'string' ? title : SITE_CONFIG.defaultTitle);

  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    robots: noIndex ? NOINDEX_ROBOTS : INDEX_ROBOTS,
    openGraph: {
      type: 'website',
      locale: SITE_CONFIG.locale,
      url: canonicalUrl,
      siteName: SITE_CONFIG.name,
      title: resolvedOgTitle,
      description,
      images: [
        {
          url: SITE_CONFIG.ogImagePath,
          width: 1200,
          height: 630,
          alt: `${SITE_CONFIG.name} — ${resolvedOgTitle}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: resolvedOgTitle,
      description,
      images: [SITE_CONFIG.twitterImagePath],
    },
  };
}

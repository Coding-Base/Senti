export interface FAQItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    q: 'How is Senti different from engagement rate?',
    a: 'Engagement counts interactions. Senti looks at what comments mean — sentiment, emotion, and intent — to help you understand how an audience is responding.',
  },
  {
    q: 'Can Senti understand local language and slang?',
    a: 'Senti is built to read dialect and mixed-language comments in context, including Pidgin, Sheng, and youth slang.',
  },
  {
    q: 'Can agencies manage multiple client brands?',
    a: 'Yes. Senti supports separate client workspaces, member permissions, budgets, and reporting.',
  },
  {
    q: 'Which platforms are supported?',
    a: 'Senti supports Instagram, TikTok, YouTube, and X.',
  },
];

export interface FAQItem {
  q: string;
  a: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    q: 'What is the Senti Score?',
    a: 'The Senti Score is a 0 to 100 rating for each creator. It combines net sentiment (30%), resonance efficiency (30%), comment quality (20%) and posting consistency (20%), using their last 10 organic posts and last 30 days of posting.',
  },
  {
    q: 'How is Senti different from engagement rate?',
    a: 'Engagement rate counts interactions. Senti also reads what the comments mean (sentiment, emotion and intent), checks how real the conversation is, and measures how much of an audience actually watches.',
  },
  {
    q: 'Which languages does Senti understand?',
    a: 'English, Pidgin, Sheng, local slang and mixed-language comments.',
  },
  {
    q: 'Which platforms does Senti support?',
    a: "Instagram, TikTok, X, YouTube and Facebook. Add a creator's handles and Senti fetches their profile, posts and audience comments.",
  },
  {
    q: 'How often is campaign data updated?',
    a: 'Every 2 hours, once you add the live posts to a campaign.',
  },
  {
    q: 'Can I put my own branding on reports?',
    a: 'Yes. Save your logos and brand colours once, edit the report text, then export as a PowerPoint or PDF.',
  },
  {
    q: 'What happens when I run out of credits?',
    a: 'Top up in small quantities, starting from 10 credits, or move to a larger monthly plan. Unused monthly credits roll over automatically on paid plans.',
  },
];

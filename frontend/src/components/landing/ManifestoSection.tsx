'use client';

import React from 'react';

export const ManifestoSection: React.FC = () => {
  return (
    <section className="manifesto">
      <div className="manifesto-inner">
        <p className="manifesto-quote reveal">
          The internet doesn&apos;t need more dashboards.<br />
          It needs <span className="accent">more listening.</span>
          <br /><br />
          <span className="muted">
            Every day, millions of people tell brands the truth in the comment
            section. Most of it goes unread. We built Senti to change that.
          </span>
        </p>
        <div className="manifesto-mark reveal d1"></div>
      </div>
    </section>
  );
};

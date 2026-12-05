'use client';

import React from 'react';
import Image from 'next/image';

export const LetterSection: React.FC = () => {
  return (
    <section className="letter-section">
      <div className="container">
        <div className="letter-card reveal scale">
          <div className="letter-mark">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" />
            </svg>
            <span>A Letter From Us</span>
          </div>
          <div className="letter-body">
            <p className="lead">
              Dear friend,
            </p>
            <p>
              Thank you for reading this far. Most people skim. The fact that
              you&apos;re still here tells us you care about what we care about —
              the difference between a campaign that looks good and one that
              actually <em>does</em> something.
            </p>
            <p>
              We built Senti because we got tired. Tired of watching
              brilliant brands waste money on creators who bought their
              followers. Tired of watching genuine creators undervalue
              themselves because nobody could prove what their audience really
              felt. Tired of the whole industry pretending that a like count is
              the same thing as love.
            </p>
            <p>
              So we built something different. Something slower, quieter, more
              careful. Something that reads every comment as if a person wrote
              it — because a person did. Something that tells you the truth
              even when the truth is hard to hear.
            </p>
            <p>
              We&apos;re not the biggest company in this space, and we&apos;re fine with
              that. We&apos;d rather be the one you trust when it matters.
            </p>
            <p>
              If that sounds like what you&apos;re looking for, we&apos;d love to work
              with you. And if it doesn&apos;t — well, we hope you find what you
              need somewhere. The industry needs more people asking better
              questions.
            </p>
            <p style={{ marginTop: '28px' }}>
              With respect,<br />
              <em>The Senti Team</em>
            </p>
          </div>
          <div className="letter-sign">
            <Image
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80"
              alt="Adaeze Nwankwo"
              width={48}
              height={48}
            />
            <div className="who">
              <strong>Adaeze Nwankwo</strong>
              <span>Co-founder &amp; CEO</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

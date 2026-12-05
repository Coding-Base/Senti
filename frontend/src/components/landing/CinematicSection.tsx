'use client';

import React from 'react';
import Image from 'next/image';

export const CinematicSection: React.FC = () => {
  return (
    <section className="section tight">
      <div className="container">
        <div className="reveal scale">
          <div className="why-visual">
            <Image
              src="https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=1600&q=80"
              alt="Serene sky and clouds"
              fill
              sizes="(max-width: 1024px) 100vw, 1200px"
              style={{ objectFit: 'cover' }}
            />
            <div className="why-overlay">
              <div className="eyebrow-light">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.6-6.2 4.6 2.4-7.4L2 9.4h7.6z" />
                </svg>
                <span>A New Perspective</span>
              </div>
              <h3>
                Most platforms count the noise.<br />
                We listen to the <em>feeling underneath it.</em>
              </h3>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

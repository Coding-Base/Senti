'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';

const slides = [
  {
    eyebrow: '01 / Discover',
    title: 'Find creators who feel right for your brand.',
    description:
      'Start with the people behind the profile: their audience, the language they use, and the conversations they inspire.',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1500&q=85',
    alt: 'Creator smiling during a portrait session',
    note: 'Creator discovery',
  },
  {
    eyebrow: '02 / Understand',
    title: 'Read the room, not just the room count.',
    description:
      'See the tone, local context, and intent inside everyday comments — not another wall of engagement totals.',
    image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1500&q=85',
    alt: 'Creative team sharing ideas around a table',
    note: 'Audience intelligence',
  },
  {
    eyebrow: '03 / Learn',
    title: 'Know what your campaign set in motion.',
    description:
      'Bring the conversation together after launch, so your next decision starts with what people actually said.',
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1500&q=85',
    alt: 'Marketing team collaborating on campaign plans',
    note: 'Campaign insight',
  },
];

export const ProductCarouselSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="home-carousel-section"
      id="journey"
      aria-labelledby="home-carousel-title"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="home-carousel-heading reveal">
        <span className="home-kicker">A closer look at Senti</span>
        <h2 id="home-carousel-title">
          From creator discovery to campaign clarity.
        </h2>
        <p>Move through the moments that turn creator marketing into a more informed decision.</p>
      </div>

      <div className="home-carousel" role="region" aria-roledescription="carousel" aria-label="Senti product journey" tabIndex={0}>
        <div className="home-carousel-stage" aria-live="off">
          {slides.map((slide, index) => {
            const offset = (index - activeIndex + slides.length) % slides.length;
            const position = offset === slides.length - 1 ? -1 : offset;
            const isActive = position === 0;

            return (
              <div
                key={slide.eyebrow}
                className={`home-carousel-slide${isActive ? ' is-active' : ''}${position === -1 ? ' is-previous' : ''}${position === 1 ? ' is-next' : ''}`}
                style={{
                  transform: `translateX(calc(-50% + ${position * 76}%)) translateZ(${isActive ? 0 : -180}px) rotateY(${position * -24}deg) scale(${isActive ? 1 : 0.88})`,
                  zIndex: isActive ? 3 : 2,
                }}
                aria-hidden={!isActive}
              >
                <Image
                  src={slide.image}
                  alt={slide.alt}
                  fill
                  unoptimized
                  sizes="(max-width: 700px) 88vw, 70vw"
                  className="home-carousel-image"
                />
                <span className="home-carousel-shade" aria-hidden="true" />
                <span className="home-carousel-note">{slide.note}</span>
                <span className="home-carousel-copy">
                  <span className="home-carousel-eyebrow">{slide.eyebrow}</span>
                  <span className="home-carousel-title">{slide.title}</span>
                  <span className="home-carousel-description">{slide.description}</span>
                </span>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

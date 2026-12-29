'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

const slides = [
  {
    eyebrow: '01 / Plan',
    title: 'Pick creators with evidence.',
    description:
      'Compare creators on real audience data, then build a proposal with projected results for your budget.',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1500&q=85',
    alt: 'Creator smiling during a portrait session',
    note: 'Senti Score',
  },
  {
    eyebrow: '02 / Understand',
    title: 'Read what your audience really means.',
    description:
      'Senti reads local slang, Pidgin, Sheng, and mixed-language comments to separate excitement from sarcasm.',
    image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1500&q=85',
    alt: 'Creative team sharing ideas around a table',
    note: 'Audience intelligence',
  },
  {
    eyebrow: '03 / Prove',
    title: 'Campaign report ready in one click.',
    description:
      'Track planned vs actual every 2 hours, then export a client-ready PowerPoint or PDF.',
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1500&q=85',
    alt: 'Marketing team collaborating on campaign plans',
    note: 'Client reporting',
  },
];

export const ProductCarouselSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [paused]);

  const goNext = () => setActiveIndex((i) => (i + 1) % slides.length);
  const goPrev = () => setActiveIndex((i) => (i - 1 + slides.length) % slides.length);

  return (
    <section
      className="home-carousel-section"
      id="journey"
      aria-labelledby="home-carousel-title"
    >
      <div className="home-carousel-heading reveal">
        <span className="home-kicker">A closer look at Senti</span>
        <h2 id="home-carousel-title">
          From brief to client report, in one place.
        </h2>
        <p>Move through the moments that turn creator marketing into measurable proof.</p>
      </div>

      <div
        className="home-carousel"
        role="region"
        aria-roledescription="carousel"
        aria-label="Senti product journey"
        tabIndex={0}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') goNext();
          if (e.key === 'ArrowLeft') goPrev();
        }}
      >
        <div
          className="home-carousel-stage"
          aria-live="off"
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setHovered(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setHovered(false);
          }}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            touchStartXRef.current = null;
            if (startX === null) return;
            const endX = e.changedTouches[0]?.clientX;
            if (endX === undefined) return;
            const delta = endX - startX;
            if (delta < -40) goNext();
            else if (delta > 40) goPrev();
          }}
        >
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
                onClick={() => {
                  if (!isActive) setActiveIndex(index);
                }}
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

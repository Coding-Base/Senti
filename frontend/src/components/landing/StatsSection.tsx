'use client';

import React, { useEffect, useRef } from 'react';

export const StatsSection: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function animate(el: HTMLElement) {
      const to = parseFloat(el.dataset.count || '0');
      const dec = parseInt(el.dataset.decimals || '0', 10);
      const suf = el.dataset.suffix || '';
      const dur = 2000;
      const start = performance.now();
      function tick(now: number) {
        const p = Math.min((now - start) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = (to * eased).toFixed(dec) + suf;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    const root = containerRef.current || document;
    const els = root.querySelectorAll<HTMLElement>('[data-count]');
    if (!('IntersectionObserver' in window)) {
      els.forEach(animate);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            animate(e.target as HTMLElement);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.5 }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <section className="stats" ref={containerRef}>
      <div className="container">
        <div className="stats-inner">
          <div className="stats-copy reveal">
            <h3>A few numbers we&apos;re proud of. <em>Just a few.</em></h3>
            <p>
              We don&apos;t fill dashboards with noise. Here are the three things
              that matter most to the brands we work with.
            </p>
          </div>

          <div className="stats-grid">
            <div className="stat reveal d1">
              <div className="num" data-count="48.2" data-decimals="1" data-suffix="M">0</div>
              <div className="lbl">Audience reached<br />across active campaigns</div>
            </div>
            <div className="stat reveal d2">
              <div className="num" data-count="98.4" data-decimals="1" data-suffix="%">0</div>
              <div className="lbl">Average human<br />audience fidelity</div>
            </div>
            <div className="stat reveal d3">
              <div className="num" data-count="42.4" data-decimals="1" data-suffix="%">0</div>
              <div className="lbl">Average conversion<br />lift per campaign</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

'use client';

import React from 'react';

export const MarqueeSection: React.FC = () => {
  return (
    <section className="marquee-sect">
      <div className="container">
        <p className="marquee-title">Trusted by category leaders across Africa &amp; Europe</p>
      </div>
      <div className="marquee-mask">
        <div className="marquee-track">
          <span>Pulse Media</span><span>AfriPay</span><span>OmniChannel</span>
          <span>Lagos Labs</span><span>Zuri Beauty</span><span>Northwind</span>
          <span>Accra Ventures</span><span>Nairobi Tech</span><span>Helios</span>
          <span>Meridian</span>
          <span>Pulse Media</span><span>AfriPay</span><span>OmniChannel</span>
          <span>Lagos Labs</span><span>Zuri Beauty</span><span>Northwind</span>
          <span>Accra Ventures</span><span>Nairobi Tech</span><span>Helios</span>
          <span>Meridian</span>
        </div>
      </div>
    </section>
  );
};

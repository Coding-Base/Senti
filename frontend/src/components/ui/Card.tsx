import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

/* Flat card: surface colour plus a hairline border. No heavy shadow. */
export const Card: React.FC<CardProps> = ({ children, hoverable = false, className = '', ...props }) => {
  return (
    <div
      className={`rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 transition-colors ${
        hoverable ? 'hover:border-[var(--line-strong)] hover:bg-[var(--surface-hover)]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};


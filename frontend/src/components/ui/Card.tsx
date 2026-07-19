import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  hoverable = false,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`bg-brand-card border border-brand-border rounded-xl p-5 shadow-lg transition-all duration-300 ${
        hoverable ? 'hover:border-brand-primary/50 hover:shadow-brand-primary/5' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

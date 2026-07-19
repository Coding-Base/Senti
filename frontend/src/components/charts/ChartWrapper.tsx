'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';

interface ChartWrapperProps {
  title: string;
  subtitle?: string;
  height?: number;
  children: React.ReactNode;
  className?: string;
}

export const ChartWrapper: React.FC<ChartWrapperProps> = ({
  title,
  subtitle,
  height = 300,
  children,
  className = '',
}) => {
  return (
    <Card className={`bg-brand-card/80 backdrop-blur-md ${className}`}>
      <div className="border-b border-brand-border/30 pb-3 mb-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-brand-muted">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xxs text-brand-muted/70 mt-1">{subtitle}</p>
        )}
      </div>
      <div style={{ width: '100%', height }}>
        {children}
      </div>
    </Card>
  );
};

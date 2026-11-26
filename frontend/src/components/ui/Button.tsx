'use client';

import React from 'react';
import MuiButton from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import type { ButtonProps as MuiButtonProps } from '@mui/material/Button';

interface ButtonProps extends Omit<MuiButtonProps, 'variant' | 'color'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  isLoading?: boolean;
}

/* Same API as before. Colours come from the Senti tokens, so light and dark just work. */
const VARIANTS = {
  primary: { bgcolor: 'var(--accent)', color: 'var(--on-accent)', border: '1px solid transparent', '&:hover': { bgcolor: 'var(--accent-hover)' } },
  secondary: { bgcolor: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', '&:hover': { bgcolor: 'var(--surface-hover)', borderColor: 'var(--line)' } },
  danger: { bgcolor: 'var(--neg)', color: '#ffffff', border: '1px solid transparent', '&:hover': { bgcolor: 'var(--neg)', opacity: 0.9 } },
  ghost: { bgcolor: 'transparent', color: 'var(--muted)', border: '1px solid transparent', '&:hover': { bgcolor: 'var(--surface-hover)', color: 'var(--text)' } },
} as const;

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  isLoading = false,
  className = '',
  disabled,
  size,
  sx,
  ...props
}) => {
  const small = size === 'small';
  return (
    <MuiButton
      {...props}
      variant="text"
      className={className}
      disabled={disabled || isLoading}
      disableElevation
      disableRipple
      sx={[
        {
          minHeight: small ? 32 : 40,
          px: small ? '12px' : '16px',
          borderRadius: small ? '10px' : '12px',
          fontSize: small ? '13px' : '0.875rem',
          fontWeight: 500,
          textTransform: 'none',
          letterSpacing: 0,
          lineHeight: 1.25,
          gap: '8px',
          transition: 'background-color .15s, color .15s',
          '&.Mui-disabled': { opacity: 0.5, color: VARIANTS[variant].color },
          '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
        },
        VARIANTS[variant],
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {isLoading && <CircularProgress size={16} color="inherit" />}
      {children}
    </MuiButton>
  );
};

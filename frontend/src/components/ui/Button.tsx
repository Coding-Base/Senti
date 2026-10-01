import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  isLoading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyle = 'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg transition-all duration-150 active:scale-[0.98] focus:outline-none focus:ring-1 focus:ring-brand-primary disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';
  
  const variants = {
    primary: 'bg-brand-primary hover:bg-[var(--accent)] text-[var(--on-primary)] hover:text-[#09090B] border border-brand-primary hover:border-[var(--accent)] shadow-sm focus:ring-[var(--accent)] font-semibold',
    secondary: 'bg-brand-card hover:bg-brand-bg text-brand-text border border-brand-border focus:ring-brand-border font-medium',
    danger: 'bg-sentiment-neg hover:bg-red-600 text-white shadow-sm focus:ring-sentiment-neg font-medium',
    ghost: 'bg-transparent hover:bg-brand-card text-brand-text focus:ring-brand-border font-medium',
  };

  return (
    <button
      className={`${baseStyle} ${variants[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : null}
      {children}
    </button>
  );
};

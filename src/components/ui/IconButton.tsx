import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function IconButton({ 
  variant = 'ghost', 
  size = 'md',
  className = '',
  style,
  children,
  ...props 
}: IconButtonProps) {
  const classes = ['btn', `btn-${variant}`, `btn-icon-${size}`, className].filter(Boolean).join(' ');

  return (
    <button
      {...props}
      className={classes}
      style={style}
    >
      {children}
    </button>
  );
}

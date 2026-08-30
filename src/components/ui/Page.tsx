import type { ReactNode } from 'react';

export function Page({ children }: { children: ReactNode }) {
  return <div className="page">{children}</div>;
}

export function PageHeader({ 
  title, 
  description, 
  actions 
}: { 
  title: string; 
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

export function PageBody({ children, className = '' }: { children: ReactNode, className?: string }) {
  return <div className={`page-body ${className}`}>{children}</div>;
}

import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}

export function PageHeader({ eyebrow, title, children }: PageHeaderProps) {
  return (
    <header className="border-b border-line bg-surface-low">
      <div className="container-page py-9 sm:py-13 lg:py-16">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="heading-1 mt-3 max-w-3xl">{title}</h1>
        {children && (
          <p className="mt-4 max-w-2xl text-[15px] leading-[1.7] text-ink-soft sm:mt-5 sm:text-base sm:leading-[1.75]">{children}</p>
        )}
      </div>
    </header>
  );
}

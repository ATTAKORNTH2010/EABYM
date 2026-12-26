import React from 'react';

/** One part of the page for trading */
export const Card: React.FC<{
  icon: React.ElementType;
  title: string;
  /** To the right of the title */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, aside, className = '', children }) => (
  <section
    className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-[#111827] ${className}`}
  >
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
        <Icon className="h-4 w-4 shrink-0 text-sky-500" />
        {title}
      </h2>
      {aside}
    </div>
    {children}
  </section>
);

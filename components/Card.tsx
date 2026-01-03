import React from 'react';

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({ title, children, className = "", noPadding = false }) => {
  return (
    <div className={`bg-zinc-800 border-2 border-white shadow-[6px_6px_0px_0px_#ffffff] ${className}`}>
      {title && (
        <div className="bg-zinc-800 px-6 py-4 border-b-2 border-white">
          <h3 className="text-xl font-bold uppercase tracking-wider text-white">{title}</h3>
        </div>
      )}
      <div className={noPadding ? "" : "p-6"}>
        {children}
      </div>
    </div>
  );
};
"use client";
import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  action?: ReactNode;
  raised?: boolean;
  children: ReactNode;
}

export function Card({
  title,
  action,
  raised = false,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={`rounded-[8px] border border-[#1F1F1F] ${
        raised ? "bg-[#121212]" : "bg-[#0A0A0A]"
      } p-4 ${className}`}
    >
      {(title || action) && (
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#1F1F1F]">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A8A8A]">
            {title}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

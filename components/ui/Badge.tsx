"use client";
import type { HTMLAttributes, ReactNode } from "react";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "gold" | "success" | "danger";
  children: ReactNode;
}

export function Badge({
  tone = "neutral",
  className = "",
  children,
  ...props
}: BadgeProps) {
  const tones = {
    neutral: "bg-[#121212] text-[#8A8A8A] border-[#1F1F1F]",
    gold: "bg-[#abeb17]/10 text-[#abeb17] border-[#abeb17]/40",
    success: "bg-[#2E7D4F]/15 text-[#6FCF97] border-[#2E7D4F]/50",
    danger: "bg-[#B3261E]/15 text-[#E5736E] border-[#B3261E]/50"
  };

  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

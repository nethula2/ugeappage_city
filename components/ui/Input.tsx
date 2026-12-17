"use client";
import type { InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
}

export function Input({
  mono = false,
  className = "",
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      className={`w-full rounded-[6px] bg-[#121212] border border-[#1F1F1F] px-3 py-2 text-[13px] text-[#F5F5F5] placeholder:text-[#555555] outline-none transition-colors duration-150 focus:border-[#abeb17] disabled:opacity-45 disabled:cursor-not-allowed ${
        mono ? "font-mono tabular-nums" : ""
      } ${className}`}
    />
  );
}

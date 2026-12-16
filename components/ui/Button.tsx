"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { playClickSound } from "../../lib/sound";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  silent?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  silent = false,
  className = "",
  onClick,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold rounded-[6px] transition-[transform,filter,background-color,border-color] duration-150 ease-out active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C9A24B] focus-visible:outline-offset-2";

  const sizes = {
    sm: "px-2.5 py-1.5 text-xs min-h-[32px]",
    md: "px-4 py-2.5 text-[13px] min-h-[42px]"
  };

  const variants = {
    primary:
      "bg-[#C9A24B] text-black border border-[#C9A24B] hover:brightness-110",
    secondary:
      "bg-transparent text-[#F5F5F5] border border-[#2A2A2A] hover:bg-[#121212] hover:brightness-110",
    danger:
      "bg-transparent text-[#E5736E] border border-[#B3261E]/60 hover:bg-[#B3261E]/15",
    ghost:
      "bg-transparent text-[#8A8A8A] border border-transparent hover:text-[#F5F5F5] hover:bg-[#121212]"
  };

  return (
    <button
      {...props}
      onClick={e => {
        if (!silent && !props.disabled) playClickSound();
        onClick?.(e);
      }}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

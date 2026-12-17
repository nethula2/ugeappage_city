"use client";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { playClickSound } from "../../lib/sound";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  silent?: boolean;
  hint?: string;
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  silent = false,
  hint,
  className = "",
  onClick,
  onMouseEnter,
  onMouseLeave,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  children,
  ...props
}: ButtonProps) {
  const [showHint, setShowHint] = useState(false);

  const base =
    "relative inline-flex items-center justify-center gap-2 font-semibold rounded-[6px] transition-[transform,filter,background-color,border-color] duration-150 ease-out active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#abeb17] focus-visible:outline-offset-2";

  const sizes = {
    sm: "px-2.5 py-1.5 text-xs min-h-[32px]",
    md: "px-4 py-2.5 text-[13px] min-h-[42px]"
  };

  const variants = {
    primary:
      "bg-[#abeb17] text-black border border-[#abeb17] hover:brightness-110",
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
      title={props.title ?? hint}
      onMouseEnter={e => {
        if (hint) setShowHint(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={e => {
        setShowHint(false);
        onMouseLeave?.(e);
      }}
      onPointerDown={e => {
        if (hint) setShowHint(true);
        onPointerDown?.(e);
      }}
      onPointerUp={e => {
        setShowHint(false);
        onPointerUp?.(e);
      }}
      onPointerCancel={e => {
        setShowHint(false);
        onPointerCancel?.(e);
      }}
      onClick={e => {
        if (!silent && !props.disabled) playClickSound();
        setShowHint(false);
        onClick?.(e);
      }}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
      {hint && showHint && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-max max-w-[210px] whitespace-normal rounded-[6px] border border-white/15 bg-[#0d0c0c]/90 backdrop-blur-md px-2.5 py-1.5 text-center text-[11px] font-normal leading-snug text-[#F5F5F5] shadow-xl"
        >
          {hint}
        </span>
      )}
    </button>
  );
}

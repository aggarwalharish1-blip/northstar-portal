import React from "react";

interface BrandMarkProps {
  className?: string;
  inverted?: boolean;
}

export function BrandMark({ className = "h-8 w-8", inverted = false }: BrandMarkProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl ${
        inverted
          ? "bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md"
          : "bg-[#0F5C4D] text-white shadow-xs"
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-[58%] w-[58%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.5L14.45 9.55L21.5 12L14.45 14.45L12 21.5L9.55 14.45L2.5 12L9.55 9.55L12 2.5Z"
          fill="currentColor"
        />
        <circle
          cx="12"
          cy="12"
          r="2.1"
          fill={inverted ? "#0F5C4D" : "#F8F7F4"}
        />
      </svg>
    </span>
  );
}

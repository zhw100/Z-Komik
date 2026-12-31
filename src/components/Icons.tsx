const PATHS = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z",
  bookmark: "M6 3h12v18l-6-4-6 4V3Z",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5M12 7v5l3.5 2",
  download: "M12 3v12m-5-5 5 5 5-5M4 20h16",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0V4ZM8 6H4a4 4 0 0 0 4 5m8-5h4a4 4 0 0 1-4 5m-4 3v4m-4 3h8",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  up: "m5 15 7-7 7 7",
  check: "m4 12.5 5 5L20 6.5",
  trash: "M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5",
  close: "M6 6l12 12M18 6 6 18",
  refresh: "M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5m-5 4a8 8 0 0 0 14 4l2-2m0 5v-5h-5",
  star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z",
  book: "M12 6c-2-1.5-5-2-8-1v14c3-1 6-.5 8 1 2-1.5 5-2 8-1V5c-3-1-6-.5-8 1Zm0 0v14",
  filter: "M4 5h16l-6 7v6l-4 2v-8L4 5Z",
  alert: "M12 3 2 20h20L12 3Zm0 6v5m0 3v.5",
  file: "M6 3h8l5 5v13H6V3Zm8 0v5h5",
  width: "M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5", filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 48 48" className="size-10 drop-shadow-[0_0_8px_#38bdf8]" aria-hidden="true">
      <path d="M24 2 43 13v22L24 46 5 35V13L24 2Z" fill="#0b2163" stroke="#7dd3fc" strokeWidth="2" />
      <path d="M15 15h18L18 33h16" fill="none" stroke="#e0f2fe" strokeWidth="4.5" strokeLinejoin="bevel" />
    </svg>
  );
}

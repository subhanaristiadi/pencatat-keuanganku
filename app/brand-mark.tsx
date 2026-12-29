type BrandMarkProps = {
  size?: number;
  className?: string;
};

/**
 * Tunas Koin: koin dengan tunas dua daun yang tumbuh dari atasnya.
 * Digambar dengan currentColor agar mengikuti warna teks kontainer.
 */
export default function BrandMark({ size = 24, className }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-brand-mark="tunas-koin"
    >
      <circle cx="12" cy="15.4" r="5.9" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 10C12 8.4 12 6.4 12 4.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M12 7.4C13.2 4.6 15.3 3.2 17.4 3.3C17.3 5.4 15.5 7.6 12 7.4Z"
        fill="currentColor"
      />
      <path
        d="M12 8.8C10.6 6.4 8.5 5.4 6.6 5.6C6.8 7.6 8.7 9.2 12 8.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

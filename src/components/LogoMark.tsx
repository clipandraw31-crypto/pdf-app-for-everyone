interface LogoMarkProps {
  className?: string;
}

/**
 * Original geometric mark for Folium — folded leaf/sheet silhouette.
 */
export function LogoMark({ className = 'w-5 h-5' }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 4.5C5 3.67157 5.67157 3 6.5 3H14.5L19 7.5V19.5C19 20.3284 18.3284 21 17.5 21H6.5C5.67157 21 5 20.3284 5 19.5V4.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M14 3V8H19"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 13C10.5 11.2 13.5 11.2 15.5 13C13.5 15.4 10.5 15.4 8.5 13Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Octagon with an X (design icon `octagon-x`, DS79); Tabler has no such icon. */
export function OctagonX({ size = 16, stroke = 1.75 }: { size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8.3 3h7.4l5.3 5.3v7.4L15.7 21H8.3L3 15.7V8.3z" />
      <path d="M9.5 9.5l5 5" />
      <path d="M14.5 9.5l-5 5" />
    </svg>
  );
}

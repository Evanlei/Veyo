/** Veyo mark: an iris whose lower half is "seen", with a single fixation point. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.75 12a9.25 9.25 0 0 0 18.5 0Z" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="2" fill="var(--accent)" />
    </svg>
  );
}

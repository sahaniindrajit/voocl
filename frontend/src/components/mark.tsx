/** The Voocl mark: level bars that form a V. The same shape as the app icon. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true" className={className}>
      <path
        d="M1 1v3.04M4 1v7.52M7 1v12M10 1v7.52M13 1v3.04"
        className="stroke-current stroke-2 [stroke-linecap:round]"
      />
    </svg>
  );
}

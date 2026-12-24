/** Says that the content of a page couldn't be loaded. */
export function LoadError({ message }: { message: string }) {
  return (
    <p role="alert" className="mb-6 rounded-lg bg-live-tint px-4 py-3 text-live">
      {message}
    </p>
  );
}

/** Where a line breaks in a text shown on one line: a quiet ↵, read as "new line". */
export function LineBreak() {
  return (
    <span role="img" aria-label="new line" className="mx-1 text-[0.85em] text-pencil">
      ↵
    </span>
  );
}

import {
  EnvelopeSimpleIcon,
  type Icon,
  LinkSimpleIcon,
  ListBulletsIcon,
  PhoneIcon,
  TextAlignLeftIcon,
} from "@phosphor-icons/react";
import { EntryActions } from "@/components/entry-actions";
import { card } from "@/components/page";
import type { Entry } from "@/hooks/use-vocabulary";
import { type SnippetKind, snippetKind } from "@/lib/vocabulary";

const kinds: Record<SnippetKind, Icon> = {
  email: EnvelopeSimpleIcon,
  link: LinkSimpleIcon,
  phone: PhoneIcon,
  list: ListBulletsIcon,
  text: TextAlignLeftIcon,
};

type SnippetCardProps = { entry: Entry; onEdit: () => void; onDelete: () => Promise<void> };

/**
 * A snippet: what's said, as a quote, and under it the text that's inserted. Its
 * text always has the height of two lines, so the cards are all the same.
 */
export function SnippetCard({ entry, onEdit, onDelete }: SnippetCardProps) {
  const KindIcon = kinds[snippetKind(entry.written)];
  return (
    <div
      className={`${card} group flex h-full flex-col px-5 pt-4 pb-4.5 transition-colors hover:bg-hover`}
    >
      <div className="flex h-8 items-center gap-2.5">
        <KindIcon className="size-5 shrink-0 text-leaf" weight="duotone" aria-hidden="true" />
        <p title={entry.said} className="min-w-0 truncate font-semibold select-text">
          “{entry.said}”
        </p>
        <EntryActions
          id={entry.id}
          name={entry.said}
          onEdit={onEdit}
          onDelete={onDelete}
          className="-mr-2 ml-auto"
        />
      </div>
      <p
        title={entry.written}
        className="mt-1.5 ml-[9px] line-clamp-2 h-11 border-l-2 border-tint-line pl-[19px] text-md break-words whitespace-pre-line text-pencil select-text"
      >
        {entry.written}
      </p>
    </div>
  );
}

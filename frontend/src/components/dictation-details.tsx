import type { ReactNode } from "react";
import { Struck } from "@/components/struck";
import type { Dictation } from "@/hooks/use-history";
import { Style } from "@/hooks/use-settings";
import { cost, duration } from "@/lib/format";
import { modeNames, styleNames } from "@/lib/names";

type DictationDetailsProps = {
  entry: Dictation;
  /** The entry's text shows what was cut already, so it isn't said again. */
  struck: boolean;
};

/** What was said, with what cleanup cut struck through, and how it was made. */
export function DictationDetails({ entry, struck }: DictationDetailsProps) {
  const cleaned = entry.cleanupModel !== "";
  const edit = entry.style === Style.StyleEdit;
  const models = `${entry.transcribeModel}${cleaned ? `, ${entry.cleanupModel}` : ""}`;
  return (
    <div className="mt-3 animate-reveal rounded-lg bg-wash px-4 py-3.5">
      {entry.raw !== entry.text && !struck && (
        <div className="mb-3.5">
          <h4 className="text-sm font-medium text-pencil">{edit ? "You asked" : "You said"}</h4>
          <p className="mt-0.5 max-w-[78ch] text-md whitespace-pre-wrap select-text">
            {edit ? entry.raw : <Struck raw={entry.raw} text={entry.text} />}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm @2xl:grid-cols-5">
        <Fact name="Words">{entry.words.toLocaleString()}</Fact>
        <Fact name="Spoken in">{duration(entry.audioSeconds)}</Fact>
        <Fact name="Ready in">{(entry.latencyMs / 1000).toFixed(1)} s</Fact>
        {cleaned && !edit && <Fact name="Style">{styleNames[entry.style]}</Fact>}
        <Fact name="Estimated cost">{cost(entry.costUsd)}</Fact>
        <Fact name={`${modeNames[entry.mode]} mode`} className="col-span-full">
          <span className="select-text">{models}</span>
        </Fact>
      </dl>
    </div>
  );
}

type FactProps = { name: string; children: ReactNode; className?: string };

function Fact({ name, children, className = "" }: FactProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-pencil">{name}</dt>
      <dd className="mt-0.5 truncate font-medium text-ink">{children}</dd>
    </div>
  );
}

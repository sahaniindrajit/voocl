import {
  CoinsIcon,
  CpuIcon,
  type Icon,
  LightningIcon,
  MicrophoneIcon,
  PenNibIcon,
} from "@phosphor-icons/react";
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
    <div className="mt-3 animate-reveal border-t border-rule pt-3 pb-1">
      {entry.raw !== entry.text && !struck && (
        <div className="mb-3.5">
          <h4 className="text-sm font-medium text-pencil">{edit ? "You asked" : "You said"}</h4>
          <p className="mt-0.5 max-w-[78ch] text-md whitespace-pre-wrap select-text">
            {edit ? entry.raw : <Struck raw={entry.raw} text={entry.text} />}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm @2xl:grid-cols-4">
        <Fact icon={MicrophoneIcon} name="Spoken in">
          {duration(entry.audioSeconds)}
        </Fact>
        <Fact icon={LightningIcon} name="Ready in">
          {(entry.latencyMs / 1000).toFixed(1)} s
        </Fact>
        {cleaned && !edit && (
          <Fact icon={PenNibIcon} name="Style">
            {styleNames[entry.style]}
          </Fact>
        )}
        <Fact icon={CoinsIcon} name="Estimated cost">
          {cost(entry.costUsd)}
        </Fact>
        <Fact icon={CpuIcon} name={`${modeNames[entry.mode]} mode`} className="col-span-full">
          <span className="select-text">{models}</span>
        </Fact>
      </dl>
    </div>
  );
}

type FactProps = { icon: Icon; name: string; children: ReactNode; className?: string };

function Fact({ icon: Icon, name, children, className = "" }: FactProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="flex items-center gap-1.5 text-pencil">
        <Icon className="size-3.5" weight="bold" aria-hidden="true" />
        {name}
      </dt>
      <dd className="mt-0.5 truncate font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}

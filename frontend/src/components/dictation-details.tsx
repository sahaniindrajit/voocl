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

/** What was said, with what cleanup cut struck through, and how it was made. */
export function DictationDetails({ entry }: { entry: Dictation }) {
  const cleaned = entry.cleanupModel !== "";
  const edit = entry.style === Style.StyleEdit;
  const models = `${entry.transcribeModel}${cleaned ? `, ${entry.cleanupModel}` : ""}`;
  return (
    <div className="mt-3 animate-reveal rounded-md border border-outline bg-page px-4 py-3.5">
      {entry.raw !== entry.text && (
        <div className="mb-3.5 border-b border-rule pb-3.5">
          <h4 className="text-sm font-medium text-pencil">{edit ? "You asked" : "You said"}</h4>
          <p className="mt-0.5 max-w-[78ch] text-md whitespace-pre-wrap select-text">
            {edit ? entry.raw : <Struck raw={entry.raw} text={entry.text} />}
          </p>
        </div>
      )}
      <dl className="flex flex-wrap gap-x-7 gap-y-3 text-sm">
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
        <Fact icon={CoinsIcon} name="Cost, about">
          {cost(entry.costUsd)}
        </Fact>
        <Fact icon={CpuIcon} name={`${modeNames[entry.mode]} mode`}>
          <span className="select-text">{models}</span>
        </Fact>
      </dl>
    </div>
  );
}

function Fact({ icon: Icon, name, children }: { icon: Icon; name: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-pencil">
        <Icon className="size-3.5" weight="bold" aria-hidden="true" />
        {name}
      </dt>
      <dd className="mt-0.5 truncate font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}

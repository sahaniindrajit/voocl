import { Info } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Link } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { Pill, RadioCard } from "@/components/radio-card";
import { AddApp, AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { Strike } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** What each style makes of the same spoken sentence. */
const examples: { style: Style; does: string; preview: ReactNode }[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    preview: "Um, so we should move the launch to Tuesday, no wait, Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips",
    preview: (
      <>
        <Strike>Um,</Strike> so we should move the launch to <Strike>Tuesday, no wait,</Strike>{" "}
        Thursday.
      </>
    ),
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences",
    preview: "I recommend moving the launch to Thursday.",
  },
];

/**
 * Under a section's title in Local mode, after its own description: why it's
 * off, and where to change that.
 */
function NeedsKey() {
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-md text-pencil">
      <Info className="size-3.5 shrink-0" aria-hidden="true" />
      <span>
        Needs an OpenAI or Claude key.{" "}
        <Link
          href="/settings/transcription"
          className="font-medium text-link underline-offset-4 hover:underline"
        >
          Change mode
        </Link>
      </span>
    </span>
  );
}

/** A section's description, with the Local mode note under it when that applies. */
function Hint({ text, local }: { text?: string; local: boolean }) {
  if (!local) return text;
  return (
    <>
      {text !== undefined && <span className="block">{text}</span>}
      <NeedsKey />
    </>
  );
}

export function StylePage() {
  const { settings, update, desktop } = useSettings();
  const local = settings.mode === Mode.ModeLocal;
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;
  const reasonId = useId();
  const apps = (settings.appStyles ?? []).length;

  return (
    <Page
      title="Style"
      intro="How Voocl tidies up what you say. The same sentence, spoken once, in each style."
    >
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className="mb-10 grid gap-2.5"
        onValueChange={(value) => {
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, preview }) => {
          const disabled = local && style === Style.StyleFormal;
          return (
            <RadioCard
              key={style}
              value={style}
              chosen={style === chosen}
              disabled={disabled}
              reasonId={disabled ? reasonId : undefined}
              title={styleNames[style]}
              badge={
                disabled && (
                  <Pill tone="muted" id={reasonId}>
                    Not in Local mode
                  </Pill>
                )
              }
              does={does}
              detail={
                <span
                  className={`block rounded-md bg-ink/[0.045] px-3 py-1.5 text-md ${disabled ? "opacity-45" : ""}`}
                >
                  {preview}
                </span>
              }
            />
          );
        })}
      </RadioGroup>
      <Section
        title="Apps"
        hint={
          <Hint
            local={local}
            text="Use another style in some apps, such as Raw in chats and Formal in email"
          />
        }
        tools={desktop === null && <AddApp disabled={local} />}
      >
        {desktop !== null ? (
          <Row>
            <p className="text-pencil">
              Wayland doesn’t tell apps which app you’re in, so one style applies everywhere.
            </p>
          </Row>
        ) : apps > 0 ? (
          <AppStyles disabled={local} />
        ) : (
          <Row>
            <p className="text-md text-pencil">No app styles yet</p>
          </Row>
        )}
      </Section>
      <Section title="Language and code" hint={local ? <Hint local /> : undefined}>
        <Translation disabled={local} />
        <SwitchSetting
          name="Programming"
          does="Write spoken code as code: “camel case user name” → userName"
          on={settings.programming}
          disabled={local}
          onChange={(programming) => {
            update({ programming }).catch(reportError);
          }}
        />
      </Section>
    </Page>
  );
}

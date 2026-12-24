import { Info } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Link } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { RadioCard } from "@/components/radio-card";
import { AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { Strike } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

type Example = { style: Style; does: string; preview: ReactNode; under?: ReactNode };

/** What each style makes of the same spoken sentence, with an AI mode. */
const examples: Example[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    preview: "Um, so we should move the launch to Tuesday, no wait, Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips",
    preview: "So we should move the launch to Thursday.",
    // As said, with what Clean takes out struck, under what it writes.
    under: (
      <>
        <Strike>Um,</Strike> so we should move the launch to <Strike>Tuesday, no wait,</Strike>{" "}
        Thursday.
      </>
    ),
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences",
    preview: "We propose moving the launch to Thursday.",
  },
];

/**
 * In Local mode, a sentence only fixed rules can clean, since they take out
 * filler words, repeats and false starts but change no other word, so they
 * can't follow a correction (docs/SPEC.md; internal/cleanup tests it).
 */
const localExamples: Example[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    preview: "Um, so we we should move the launch to uh Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and false starts",
    preview: "So we should move the launch to Thursday.",
    under: (
      <>
        <Strike>Um,</Strike> so <Strike>we</Strike> we should move the launch to <Strike>uh</Strike>{" "}
        Thursday.
      </>
    ),
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences",
    preview: "We propose moving the launch to Thursday.",
  },
];

type PreviewProps = { chosen: boolean; off: boolean; children: ReactNode; under?: ReactNode };

/**
 * A style's sample as a quote: no fill, a 2 px rule on its left (the
 * logo's green on the chosen card, as an accent, not a control), 15 px, and
 * for Clean what was said, struck, in 13 px pencil under it. A style that's
 * off shows its sample in pencil.
 */
function Preview({ chosen, off, children, under }: PreviewProps) {
  return (
    <span className={`block border-l-2 pl-3 ${chosen ? "border-brand-ink" : "border-line"}`}>
      <span className={`block text-base ${off ? "text-pencil/70" : "text-ink"}`}>{children}</span>
      {/* What was said, 13 px pencil, its struck words' line at 70% so the result leads. */}
      {under !== undefined && (
        <span className="mt-0.5 block text-sm text-pencil [--strike:color-mix(in_oklab,var(--pencil)_70%,transparent)]">
          {under}
        </span>
      )}
    </span>
  );
}

/**
 * In Local mode, once, under the styles: what needs a key, and where to
 * change the mode. Every control it names is off the same way; Formal also
 * says why in its own line.
 */
function LocalNotice() {
  return (
    <p className="mb-10 flex items-center gap-2 text-md text-pencil">
      <Info className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        App styles, translation and programming need an OpenAI or Claude key
        <span aria-hidden="true"> · </span>
        <Link
          href="/settings/transcription"
          className="font-medium text-link underline-offset-4 hover:underline"
        >
          Change mode
        </Link>
      </span>
    </p>
  );
}

export function StylePage() {
  const { settings, update, desktop } = useSettings();
  const local = settings.mode === Mode.ModeLocal;
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;
  const reasonId = useId();
  const shown = local ? localExamples : examples;

  return (
    <Page
      title="Style"
      intro="How Voocl tidies up what you say. The same sentence, spoken once, in each style."
    >
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className={`${local ? "mb-4" : "mb-10"} grid gap-2.5`}
        onValueChange={(value) => {
          const picked = shown.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {shown.map(({ style, does, preview, under }) => {
          const disabled = local && style === Style.StyleFormal;
          return (
            <RadioCard
              key={style}
              value={style}
              chosen={style === chosen}
              disabled={disabled}
              reasonId={disabled ? reasonId : undefined}
              title={styleNames[style]}
              does={
                disabled ? (
                  <>
                    {does};{" "}
                    <span id={reasonId} className="text-pencil">
                      needs an OpenAI or Claude key
                    </span>
                  </>
                ) : (
                  does
                )
              }
              detail={
                <Preview chosen={style === chosen} off={disabled} under={under}>
                  {preview}
                </Preview>
              }
            />
          );
        })}
      </RadioGroup>
      {local && <LocalNotice />}
      <Section
        title="Apps"
        hint="Use another style in some apps, such as Raw in chats and Formal in email"
      >
        {desktop !== null ? (
          <Row>
            <p className="text-pencil">
              Wayland doesn’t tell apps which app you’re in, so one style applies everywhere
            </p>
          </Row>
        ) : (
          <AppStyles disabled={local} />
        )}
      </Section>
      <Section title="Language and code">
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

import { Info } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Link } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { RadioCard } from "@/components/radio-card";
import { AddApp, AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { Strike } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** A sentence as said, with what Clean takes out struck, under what Clean writes. */
const spoken = (
  <>
    <Strike>Um,</Strike> so we should move the launch to <Strike>Tuesday, no wait,</Strike>{" "}
    Thursday.
  </>
);

/** What each style makes of the same spoken sentence. */
const examples: { style: Style; does: string; preview: ReactNode; under?: ReactNode }[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    preview: "Um, so we should move the launch to Tuesday, no wait, Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips",
    preview: "So we should move the launch to Thursday.",
    under: spoken,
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
      <span className={`block text-base ${off ? "text-pencil" : "text-ink"}`}>{children}</span>
      {under !== undefined && <span className="mt-0.5 block text-sm text-pencil">{under}</span>}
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
        Formal, app styles, translation and programming need an OpenAI or Claude key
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
  const apps = (settings.appStyles ?? []).length;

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
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, preview, under }) => {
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
                    {does}; <span id={reasonId}>needs an OpenAI or Claude key</span>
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
        tools={desktop === null && <AddApp disabled={local} />}
        // With no app yet, one plain muted line under the description, no group around it.
        bare={desktop === null && apps === 0}
      >
        {desktop !== null ? (
          <Row>
            <p className="text-pencil">
              Wayland doesn’t tell apps which app you’re in, so one style applies everywhere
            </p>
          </Row>
        ) : apps > 0 ? (
          <AppStyles disabled={local} />
        ) : (
          <p className="text-md text-pencil">No apps yet</p>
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

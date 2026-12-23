import { useId } from "react";
import { Link } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { Pill, RadioCard } from "@/components/radio-card";
import { AddApp, AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

// Short enough for one line each, so the three cards are the same height.
// Raw keeps filler words, so its sentence has them, unmarked.
const examples: { style: Style; does: string; sentence: string }[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    sentence: "Um, so we should move the launch to Tuesday, no wait, Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips",
    sentence: "So we should move the launch to Thursday.",
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences",
    sentence: "I recommend moving the launch to Thursday.",
  },
];

/** In Local mode, next to the Apps title: why they're off and where to change it. */
function ChangeMode() {
  return (
    <p className="flex items-center gap-3 text-md text-pencil">
      Needs an OpenAI or Claude key
      <Link
        href="/settings/transcription"
        className="font-medium text-link underline-offset-4 hover:underline"
      >
        Change mode
      </Link>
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
        className="mb-10 grid gap-2.5"
        onValueChange={(value) => {
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, sentence }) => {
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
                  <Pill tone="warn" id={reasonId}>
                    Not in Local mode
                  </Pill>
                )
              }
              does={does}
              detail={<span className="block truncate">{sentence}</span>}
            />
          );
        })}
      </RadioGroup>
      <Section
        title="Apps"
        hint="Use another style in some apps, such as Raw in chats and Formal in email"
        tools={local ? <ChangeMode /> : desktop === null && apps > 0 && <AddApp />}
        bare={desktop === null && apps === 0}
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
          <AddApp empty disabled={local} />
        )}
      </Section>
      <Section
        title="Language and code"
        hint={local ? "Translation and code need an OpenAI or Claude key." : undefined}
      >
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

import { Info } from "lucide-react";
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

/** Words of an example; those marked out are filler words, muted in Raw, which keeps them. */
type Words = [text: string, out?: boolean][];

// Short enough for one line each, so the three cards are the same height.
const examples: { style: Style; does: string; words: Words }[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it",
    words: [
      ["Um,", true],
      [" so we should move the launch to "],
      ["Tuesday, no wait,", true],
      [" Thursday."],
    ],
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips",
    words: [["So we should move the launch to Thursday."]],
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences",
    words: [["I recommend moving the launch to Thursday."]],
  },
];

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
      {local && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-rule px-4 py-3 text-sm">
          <Info className="size-4 shrink-0 text-pencil" strokeWidth={1.75} aria-hidden="true" />
          <p id={reasonId} className="mr-auto text-pencil">
            Formal and per-app styles need an OpenAI or Claude key.
          </p>
          <Link
            href="/settings/transcription"
            className="shrink-0 font-medium text-link underline-offset-4 hover:underline"
          >
            Change mode
          </Link>
        </div>
      )}
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className="mb-10 grid gap-2.5"
        onValueChange={(value) => {
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, words }) => {
          const disabled = local && style === Style.StyleFormal;
          return (
            <RadioCard
              key={style}
              value={style}
              chosen={style === chosen}
              disabled={disabled}
              reasonId={disabled ? reasonId : undefined}
              title={styleNames[style]}
              badge={disabled && <Pill>Not in Local mode</Pill>}
              does={does}
              detail={
                <span className="block truncate">
                  {words.map(([text, out]) => (
                    <span key={text} className={out === true ? "text-pencil" : undefined}>
                      {text}
                    </span>
                  ))}
                </span>
              }
            />
          );
        })}
      </RadioGroup>
      {!local && (
        <>
          <Section
            title="Apps"
            hint="Use another style in some apps, such as Raw in chats and Formal in email"
            tools={desktop === null && <AddApp />}
          >
            {desktop !== null ? (
              <Row>
                <p className="text-pencil">
                  Wayland doesn’t tell apps which app you’re in, so one style applies everywhere.
                </p>
              </Row>
            ) : apps > 0 ? (
              <AppStyles />
            ) : (
              <Row>
                <p className="text-pencil">No app styles yet</p>
              </Row>
            )}
          </Section>
          <Section title="Language and code">
            <Translation />
            <SwitchSetting
              name="Programming"
              does="Write spoken code as code: “camel case user name” → userName"
              on={settings.programming}
              onChange={(programming) => {
                update({ programming }).catch(reportError);
              }}
            />
          </Section>
        </>
      )}
    </Page>
  );
}

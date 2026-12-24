import { InfoIcon } from "@phosphor-icons/react";
import { useId } from "react";
import { Link } from "wouter";
import { ChoiceRow } from "@/components/choice-row";
import { choices as choicesPanel, Page, Row, Section } from "@/components/page";
import { AddAppStyle, AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { StruckWords } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";
import { withCuts } from "@/lib/strike";

/** A sentence as it's said, and as each style writes it. */
type Example = { said: string; clean: string; formal: string; does: string };

/** The fixed rules of Local mode can clean it too (internal/cleanup tests it). */
const example: Example = {
  said: "Um, tell Sam I’ll be there at six, no, seven.",
  clean: "Tell Sam I’ll be there at seven.",
  formal: "Please tell Sam that I will arrive at seven.",
  does: "Ums and corrections removed",
};

type Choice = { style: Style; does: string; writes: string };

const choices: Choice[] = [
  { style: Style.StyleRaw, does: "Exactly as you said it", writes: example.said },
  {
    style: Style.StyleClean,
    does: example.does,
    writes: example.clean,
  },
  {
    style: Style.StyleFormal,
    does: "Complete sentences",
    writes: example.formal,
  },
];

/** The radio, the style and its sentence. */
const columns =
  "grid grid-cols-[1.125rem_minmax(0,1fr)] gap-x-3.5 gap-y-2 @2xl:grid-cols-[1.125rem_minmax(0,14rem)_minmax(0,1fr)]";

/**
 * In Local mode, once, under the styles: what needs another mode, and where to
 * change the mode. Every control it names is off the same way; Formal also
 * says why in its own line.
 */
function LocalNotice() {
  return (
    <p className="mb-9 flex items-center gap-2 text-sm text-pencil">
      <InfoIcon className="size-4.5 shrink-0" aria-hidden="true" />
      <span>
        App styles, translation and programming need OpenAI or Claude mode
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

  return (
    <Page title="Style" intro="How Voocl tidies up what you say">
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className={`${local ? "mb-4" : "mb-9"} ${choicesPanel}`}
        onValueChange={(value) => {
          const picked = choices.find((c) => (c.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {choices.map(({ style, does, writes }) => {
          const disabled = local && style === Style.StyleFormal;
          return (
            <ChoiceRow
              key={style}
              value={style}
              chosen={style === chosen}
              columns={columns}
              disabled={disabled}
              reasonId={disabled ? reasonId : undefined}
              title={styleNames[style]}
              does={
                disabled ? (
                  <>
                    {does}; <span id={reasonId}>not in Local</span>
                  </>
                ) : (
                  does
                )
              }
            >
              <span className="text-md @max-2xl:col-start-2">
                {style === Style.StyleClean ? (
                  <StruckWords words={withCuts(example.said, writes) ?? []} />
                ) : (
                  writes
                )}
              </span>
            </ChoiceRow>
          );
        })}
      </RadioGroup>
      {local && <LocalNotice />}
      <Section
        title="Apps"
        hint="Use another style in some apps, such as Raw in code and Formal in email"
        tools={desktop === null && <AddAppStyle disabled={local} />}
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
          does="“camel case user name” becomes userName"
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

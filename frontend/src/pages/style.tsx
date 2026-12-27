import {
  BriefcaseIcon,
  type Icon,
  InfoIcon,
  QuotesIcon,
  TextStrikethroughIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useId } from "react";
import { Link } from "wouter";
import { ChoiceCard } from "@/components/choice-card";
import { Page, Row, Section, Stage } from "@/components/page";
import { AddAppStyle, AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { Struck } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** A sentence as it's said, and as each style writes it. */
type Example = { said: string; clean: string; formal: string; does: string };

/** The fixed rules of Local mode can clean it too (internal/cleanup tests it). */
const example: Example = {
  said: "Um, tell Sam I’ll be there at six, no, seven.",
  clean: "Tell Sam I’ll be there at seven.",
  formal: "Please tell Sam that I will arrive at seven.",
  does: "Ums and corrections removed",
};

type Choice = { style: Style; icon: Icon; does: string; writes: string };

const choices: Choice[] = [
  { style: Style.StyleRaw, icon: QuotesIcon, does: "Exactly as you said it", writes: example.said },
  {
    style: Style.StyleClean,
    icon: TextStrikethroughIcon,
    does: example.does,
    writes: example.clean,
  },
  {
    style: Style.StyleFormal,
    icon: BriefcaseIcon,
    does: "Complete sentences",
    writes: example.formal,
  },
];

/** The sentence the styles are compared on, with what the chosen one takes out struck. */
function Said({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4">
      <Stage className="px-5 py-5">
        <p className="text-sm font-medium text-pencil">You say</p>
        <p className="mt-1 text-lg font-medium text-balance @min-[40rem]:text-lead @min-[40rem]:tracking-[-0.015em] @min-[40rem]:[--strike-width:2.5px]">
          “{children}”
        </p>
      </Stage>
    </div>
  );
}

/**
 * In Local mode, once, under the styles: what needs another mode, and where to
 * change the mode. Every control it names is off the same way; Formal also
 * says why in its own line.
 */
function LocalNotice() {
  return (
    <p className="mb-9 flex items-center gap-2 text-md text-pencil">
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
  const seesApps = desktop?.apps ?? true;
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;
  const reasonId = useId();

  return (
    <Page title="Style" intro="How Voocl tidies up what you say">
      <Said>
        {chosen === Style.StyleRaw ? (
          example.said
        ) : (
          <Struck raw={example.said} text={example.clean} />
        )}
      </Said>
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className={`${local ? "mb-4" : "mb-9"} grid gap-4 @2xl:grid-cols-3`}
        onValueChange={(value) => {
          const picked = choices.find((c) => (c.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {choices.map(({ style, icon, does, writes }) => {
          const disabled = local && style === Style.StyleFormal;
          return (
            <ChoiceCard
              key={style}
              value={style}
              chosen={style === chosen}
              icon={icon}
              brief={writes}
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
              <span className={`block text-md ${disabled ? "text-pencil" : ""}`}>{writes}</span>
            </ChoiceCard>
          );
        })}
      </RadioGroup>
      {local && <LocalNotice />}
      <Section
        title="Apps"
        hint="Use another style in some apps, such as Raw in code and Formal in email"
        tools={seesApps && <AddAppStyle disabled={local} />}
      >
        {!seesApps ? (
          <Row>
            <p className="text-pencil">
              This desktop doesn’t tell Voocl which app you’re in, so one style applies everywhere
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

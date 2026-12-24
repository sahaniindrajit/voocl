import {
  BracketsCurlyIcon,
  BriefcaseIcon,
  type Icon,
  InfoIcon,
  QuotesIcon,
  TextStrikethroughIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useId } from "react";
import { Link } from "wouter";
import { ChoiceCard } from "@/components/choice-card";
import { Page, Row, Section } from "@/components/page";
import { AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { Struck } from "@/components/struck";
import { RadioGroup } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** A sentence as it's said, and as each style writes it. */
type Example = { said: string; clean: string; formal: string; does: string };

/** With an AI mode, a correction, which takes understanding. */
const example: Example = {
  said: "Um, tell Sam I’ll be there at six, no, seven.",
  clean: "Tell Sam I’ll be there at seven.",
  formal: "Please tell Sam that I will arrive at seven.",
  does: "Ums and corrections removed",
};

/**
 * In Local mode, a sentence only fixed rules can clean, since they take out
 * filler words, repeats and false starts but change no other word, so they
 * can't follow a correction (docs/SPEC.md; internal/cleanup tests it).
 */
const localExample: Example = {
  said: "Um, tell Sam I’ll I’ll be there at uh seven.",
  clean: "Tell Sam I’ll be there at seven.",
  formal: "Please tell Sam that I will arrive at seven.",
  does: "Ums and repeats removed",
};

type Choice = { style: Style; icon: Icon; does: string; writes: string };

const choicesOf = (e: Example): Choice[] => [
  { style: Style.StyleRaw, icon: QuotesIcon, does: "Exactly as you said it", writes: e.said },
  { style: Style.StyleClean, icon: TextStrikethroughIcon, does: e.does, writes: e.clean },
  {
    style: Style.StyleFormal,
    icon: BriefcaseIcon,
    does: "Complete sentences",
    writes: e.formal,
  },
];

/** The sentence the styles are compared on, with what the chosen one takes out struck. */
function Said({ children }: { children: ReactNode }) {
  return (
    <div className="@container mb-4 rounded-lg border border-transparent bg-stage">
      <div data-theme="dark" data-stage="" className="px-5 py-5 text-ink">
        <p className="text-sm font-medium text-pencil">You say</p>
        <p className="mt-1 text-lg font-medium text-balance @min-[50rem]:text-figure @min-[50rem]:leading-9 @min-[50rem]:tracking-[-0.012em] @min-[50rem]:[--strike-width:3px]">
          “{children}”
        </p>
      </div>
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
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;
  const reasonId = useId();
  const shown = local ? localExample : example;

  return (
    <Page title="Style" intro="How Voocl tidies up what you say">
      <Said>
        {chosen === Style.StyleRaw ? shown.said : <Struck raw={shown.said} text={shown.clean} />}
      </Said>
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className={`${local ? "mb-4" : "mb-9"} grid gap-4 @2xl:grid-cols-3`}
        onValueChange={(value) => {
          const picked = choicesOf(shown).find((c) => (c.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {choicesOf(shown).map(({ style, icon, does, writes }) => {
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
              <span className={`block text-base ${disabled ? "text-pencil" : ""}`}>{writes}</span>
            </ChoiceCard>
          );
        })}
      </RadioGroup>
      {local && <LocalNotice />}
      <Section
        aside
        title="Apps"
        hint="Use another style in some apps, such as Raw in code and Formal in email"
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
      <Section aside title="Language and code">
        <Translation disabled={local} />
        <SwitchSetting
          icon={BracketsCurlyIcon}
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

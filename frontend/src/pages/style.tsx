import { Link } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

/** Words of an example; those marked out are what Clean takes out. */
type Words = [text: string, out?: boolean][];

const examples: { style: Style; does: string; words: Words }[] = [
  {
    style: Style.StyleRaw,
    does: "Exactly as you said it.",
    words: [
      ["Um", true],
      [" so I had a look at the numbers and "],
      ["uh", true],
      [" we should move the launch to "],
      ["Tuesday, no wait,", true],
      [" Thursday."],
    ],
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips.",
    words: [["So I had a look at the numbers, and we should move the launch to Thursday."]],
  },
  {
    style: Style.StyleFormal,
    does: "Complete, professional sentences.",
    words: [["I have reviewed the numbers, and I recommend moving the launch to Thursday."]],
  },
];

export function StylePage() {
  const { settings, update, desktop } = useSettings();
  const local = settings.mode === Mode.ModeLocal;
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;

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
        {examples.map(({ style, does, words }) => {
          const disabled = local && style === Style.StyleFormal;
          const active = style === chosen;
          return (
            <div
              key={style}
              className={`rounded-lg border transition-[border-color,background-color,box-shadow] ${
                active
                  ? "border-leaf bg-[color-mix(in_oklch,var(--leaf)_4%,var(--paper))] shadow-[0_0_0_0.5px_var(--leaf)]"
                  : disabled
                    ? "border-rule bg-paper"
                    : "border-rule bg-paper hover:border-control"
              }`}
            >
              <label className={`block px-5 pt-4 pb-5 ${disabled ? "opacity-60" : ""}`}>
                <span className="flex items-center gap-3.5">
                  <RadioGroupItem value={style} disabled={disabled} />
                  <span className="font-semibold">{styleNames[style]}</span>
                  <span className="text-sm text-pencil">{does}</span>
                </span>
                <span
                  className={`mt-3 ml-8 block rounded-md px-4 py-3 ${active ? "bg-paper shadow-[0_0_0_1px_var(--rule)]" : "bg-wash"}`}
                >
                  {words.map(([text, out]) =>
                    out === true ? (
                      <s key={text} className="text-pencil decoration-pencil/70">
                        {text}
                      </s>
                    ) : (
                      <span key={text}>{text}</span>
                    ),
                  )}
                </span>
              </label>
              {disabled && (
                <p className="-mt-2 ml-[3.25rem] pb-4 text-sm text-pencil">
                  Needs an OpenAI or Claude key.{" "}
                  <Link
                    href="/settings/transcription"
                    className="font-medium text-link underline-offset-4 hover:underline"
                  >
                    Change the mode
                  </Link>
                </p>
              )}
            </div>
          );
        })}
      </RadioGroup>
      {!local && (
        <>
          <Section
            title="Apps"
            hint="Use another style in some apps, such as Raw in chats and Formal in email."
          >
            {desktop === null ? (
              <AppStyles />
            ) : (
              <Row>
                <p className="text-pencil">
                  Wayland doesn’t tell apps which app you’re in, so one style applies everywhere.
                </p>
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

import { Page, Row, Section } from "@/components/page";
import { AppStyles } from "@/components/settings/app-styles";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Translation } from "@/components/settings/translation";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mode, Style, useSettings } from "@/hooks/use-settings";
import { styleNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";

const examples = [
  {
    style: Style.StyleRaw,
    does: "As you said it.",
    text: "Um so I had a look at the numbers and uh we should move the launch to Tuesday, no wait, Thursday.",
  },
  {
    style: Style.StyleClean,
    does: "Without filler words, repeats and slips.",
    text: "So I had a look at the numbers, and we should move the launch to Thursday.",
  },
  {
    style: Style.StyleFormal,
    does: "In complete, professional sentences.",
    text: "I have reviewed the numbers, and I recommend moving the launch to Thursday.",
  },
] as const;

export function StylePage() {
  const { settings, update, desktop } = useSettings();
  const local = settings.mode === Mode.ModeLocal;
  const chosen = local && settings.style === Style.StyleFormal ? Style.StyleClean : settings.style;

  return (
    <Page
      title="Style"
      intro={
        local
          ? "In Local mode, Clean takes out filler words and repeats. Formal needs an OpenAI or Claude key."
          : "How Voocl tidies up what you say. The same sentence, spoken once, in each style."
      }
    >
      <RadioGroup
        aria-label="Style"
        value={chosen}
        className="mb-9 grid gap-3"
        onValueChange={(value) => {
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, text }) => {
          const disabled = local && style === Style.StyleFormal;
          const active = style === chosen;
          return (
            <label
              key={style}
              className={`grid grid-cols-[auto_11rem_minmax(0,1fr)] items-start gap-x-4 rounded-xl border px-5 py-4 transition-colors ${
                active ? "border-leaf bg-leaf/8 ring-1 ring-leaf" : "border-rule hover:border-line"
              } ${disabled ? "opacity-45" : ""}`}
            >
              <RadioGroupItem value={style} disabled={disabled} className="mt-0.5" />
              <span>
                <span className="block font-semibold">{styleNames[style]}</span>
                <span className="block text-sm text-pencil">{does}</span>
              </span>
              <span className={`block ${active ? "" : "text-pencil"}`}>{text}</span>
            </label>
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
              does="Type spoken code the way it’s written: “camel case user name” becomes userName"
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

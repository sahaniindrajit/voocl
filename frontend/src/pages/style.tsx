import { Page, Row } from "@/components/page";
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
  const chosen = local ? Style.StyleRaw : settings.style;

  return (
    <Page title="Style">
      <Row className="pb-4">
        <p className="max-w-[30rem] text-pencil">
          {local
            ? "Clean and Formal need an OpenAI or Claude key. Local mode always writes what you said."
            : "The same sentence, spoken once, in each style."}
        </p>
      </Row>
      <RadioGroup
        aria-label="Style"
        value={chosen}
        onValueChange={(value) => {
          const picked = examples.find((e) => (e.style as string) === value);
          if (picked) update({ style: picked.style }).catch(reportError);
        }}
      >
        {examples.map(({ style, does, text }) => {
          const disabled = local && style !== Style.StyleRaw;
          return (
            <label key={style} className={`block ${disabled ? "opacity-50" : ""}`}>
              <Row
                className="py-4"
                margin={
                  <>
                    <span className="flex items-center justify-end gap-2.5 font-semibold">
                      {styleNames[style]}
                      <RadioGroupItem value={style} disabled={disabled} />
                    </span>
                    <span className="mt-0.5 block text-sm text-pencil">{does}</span>
                  </>
                }
              >
                <p className={style === chosen ? "" : "text-pencil"}>{text}</p>
              </Row>
            </label>
          );
        })}
      </RadioGroup>
      {!local && (
        <>
          <div className="h-6" />
          {desktop === null ? (
            <AppStyles />
          ) : (
            <Row className="py-2" margin={<h2 className="py-1.5 text-pencil">Other style in</h2>}>
              <p className="max-w-[30rem] py-1.5 text-pencil">
                Wayland doesn’t tell apps which app you’re in, so one style applies everywhere.
              </p>
            </Row>
          )}
          <div className="h-4" />
          <Translation />
          <SwitchSetting
            name="Programming"
            does="Type spoken code the way it’s written: “camel case user name” becomes userName"
            on={settings.programming}
            onChange={(programming) => {
              update({ programming }).catch(reportError);
            }}
          />
        </>
      )}
    </Page>
  );
}

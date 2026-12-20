import { type ReactNode, useState } from "react";
import { Page, Row } from "@/components/page";
import { MicrophonePicker } from "@/components/settings/microphone-picker";
import { ModeNeeds } from "@/components/settings/mode-needs";
import { ModePicker } from "@/components/settings/mode-picker";
import { ShortcutPresets } from "@/components/settings/shortcut-presets";
import { TryIt } from "@/components/try-it";
import { Button } from "@/components/ui/button";
import { ModelState, useModel } from "@/hooks/use-model";
import { Mode, useSettings } from "@/hooks/use-settings";
import { closeWindow } from "@/lib/close-window";
import { modeNames } from "@/lib/names";
import { reportError } from "@/lib/report-error";
import { anyOf } from "@/lib/shortcuts";

/** First-run setup: one step after the other, on one page. */
export function OnboardingPage() {
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  const missing = useMissing();
  const next = () => {
    setStep(step + 1);
  };

  const steps: { name: string; content: ReactNode; result: string }[] = [
    {
      name: "Microphone",
      result: settings.microphoneId === "" ? "System default" : "Chosen",
      content: (
        <>
          <MicrophonePicker alwaysTest />
          <Continue onClick={next} />
        </>
      ),
    },
    {
      name: "Mode",
      result: modeNames[settings.mode],
      content: (
        <>
          <ModePicker />
          <p className="mt-3 text-sm text-pencil">You can change this at any time.</p>
        </>
      ),
    },
    {
      name: "Shortcuts",
      result: anyOf(settings.shortcuts.pushToTalk),
      content: (
        <>
          <p className="pt-1.5">
            Hold <b>{anyOf(settings.shortcuts.pushToTalk)}</b> while you speak, and let go when
            you’re done.
          </p>
          <p className="mt-2">
            For longer texts, press <b>{anyOf(settings.shortcuts.handsFree)}</b> to start and again
            to stop. Esc cancels.
          </p>
          <div className="mt-3">
            <ShortcutPresets />
          </div>
          <Continue onClick={next} />
        </>
      ),
    },
    {
      name: "Try it",
      result: "",
      content: (
        <TryIt
          onFinish={() => {
            update({ onboardingDone: true }).then(closeWindow).catch(reportError);
          }}
        />
      ),
    },
  ];

  return (
    <main className="h-full overflow-y-auto">
      <Page title="Set up Voocl">
        <Row className="pb-4">
          <p className="max-w-[30rem] text-pencil">
            Hold a key, speak, and what you said appears where your cursor is, in any app.
          </p>
        </Row>
        {steps.map(({ name, content, result }, i) => (
          <section key={name} aria-current={i === step ? "step" : undefined}>
            <Row
              className="py-1.5"
              margin={
                <h2 className={`py-1.5 ${i === step ? "font-semibold" : "text-pencil"}`}>{name}</h2>
              }
            >
              {i === step && content}
              {i < step && (
                <p className="flex items-baseline gap-4 py-1.5">
                  {result}
                  <Button
                    variant="quiet"
                    aria-label={`Change ${name.toLowerCase()}`}
                    onClick={() => {
                      setStep(i);
                    }}
                  >
                    Change
                  </Button>
                </p>
              )}
            </Row>
            {i === step && name === "Mode" && (
              <>
                <ModeNeeds />
                <Row>
                  <Continue onClick={next} missing={missing} />
                </Row>
              </>
            )}
          </section>
        ))}
      </Page>
    </main>
  );
}

function Continue({ onClick, missing }: { onClick: () => void; missing?: string | undefined }) {
  return (
    <p className="mt-5 flex items-center gap-4">
      <Button onClick={onClick} disabled={missing !== undefined}>
        Continue
      </Button>
      <span className="text-sm text-pencil">{missing}</span>
    </p>
  );
}

/** What the chosen mode still needs before the next step, if anything. */
function useMissing(): string | undefined {
  const { settings, hasOpenaiKey, hasAnthropicKey } = useSettings();
  const { status } = useModel();
  if (settings.mode === Mode.ModeOpenAI) return hasOpenaiKey ? undefined : "Save your key first.";
  if (settings.mode === Mode.ModeClaude && !hasAnthropicKey) return "Save your key first.";
  return status?.state === ModelState.StateMissing ? "Start the download first." : undefined;
}

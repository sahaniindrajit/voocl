import { useId } from "react";
import { useLocation, useParams } from "wouter";
import { Page, panel, Section } from "@/components/page";
import { About } from "@/components/settings/about";
import { ClearHistory, RetentionSelect } from "@/components/settings/history-settings";
import { MicrophoneSetting } from "@/components/settings/microphone-picker";
import { ModePicker } from "@/components/settings/mode-picker";
import { ModelNames } from "@/components/settings/model-names";
import { Setting } from "@/components/settings/setting";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { ThemePicker } from "@/components/settings/theme-picker";
import { Disclosure } from "@/components/ui/disclosure";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const tabs: [string, string][] = [
  ["general", "General"],
  ["shortcuts", "Shortcuts"],
  ["transcription", "Transcription"],
  ["about", "About"],
];

/** The settings, on tabs. The tab is in the address: #/settings/shortcuts. */
export function SettingsPage() {
  const { tab } = useParams<{ tab?: string }>();
  const [, navigate] = useLocation();
  const current = tabs.find(([key]) => key === tab)?.[0] ?? "general";

  return (
    <Tabs
      value={current}
      onValueChange={(value) => {
        navigate(`/settings/${value}`, { replace: true });
      }}
    >
      <Page
        title="Settings"
        pinned
        tools={
          <TabsList aria-label="Settings">
            {tabs.map(([key, name]) => (
              <TabsTrigger key={key} value={key}>
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
        }
      >
        <TabsContent value="general">
          <General />
        </TabsContent>
        <TabsContent value="shortcuts">
          <ShortcutSettings />
        </TabsContent>
        <TabsContent value="transcription">
          <Transcription />
        </TabsContent>
        <TabsContent value="about">
          <About />
        </TabsContent>
      </Page>
    </Tabs>
  );
}

function General() {
  const { settings, update } = useSettings();
  const countsInstalls = useCountsInstalls();
  const keepId = useId();
  const set = (changes: Partial<Settings>) => {
    update(changes).catch(reportError);
  };
  return (
    <>
      <Section title="Dictation">
        <MicrophoneSetting />
        <SwitchSetting
          name="Play a sound when recording starts and stops"
          on={settings.sounds}
          onChange={(sounds) => {
            set({ sounds });
          }}
        />
        <SwitchSetting
          name="Mute other sounds while you dictate"
          on={settings.muteMedia}
          onChange={(muteMedia) => {
            set({ muteMedia });
          }}
        />
        <SwitchSetting
          name="Say “press enter” to send"
          does="End a dictation with “press enter” and Voocl presses the key"
          on={settings.pressEnter}
          onChange={(pressEnter) => {
            set({ pressEnter });
          }}
        />
        <SwitchSetting
          name="Always show the floating bar"
          does="The small bar at the bottom of the screen, also while you’re not dictating"
          on={settings.alwaysShowBar}
          onChange={(alwaysShowBar) => {
            set({ alwaysShowBar });
          }}
        />
      </Section>
      <Section title="App">
        <Setting name="Theme">
          <ThemePicker />
        </Setting>
        <SwitchSetting
          name="Start Voocl when you sign in"
          on={settings.launchAtStartup}
          onChange={(launchAtStartup) => {
            set({ launchAtStartup });
          }}
        />
        {countsInstalls && (
          <SwitchSetting
            name="Share an anonymous install count"
            does="A random ID, the version and the system, once a day"
            on={settings.telemetry}
            onChange={(telemetry) => {
              set({ telemetry });
            }}
          />
        )}
      </Section>
      <Section title="History">
        <Setting
          name="Keep dictations for"
          hint="Only the text, and only on this computer"
          hintId={keepId}
        >
          <RetentionSelect hintId={keepId} />
        </Setting>
        <Setting name="Clear history" hint="Deletes every dictation, but not the usage totals">
          <ClearHistory />
        </Setting>
      </Section>
    </>
  );
}

function Transcription() {
  const { settings } = useSettings();
  return (
    <>
      <Section
        title="Mode"
        hint="Where your speech becomes text, and who cleans it up. English only."
        bare
      >
        <ModePicker />
      </Section>
      {settings.mode !== Mode.ModeLocal && (
        <Disclosure label="Advanced" className="-mt-3">
          <div className={panel}>
            <ModelNames />
          </div>
        </Disclosure>
      )}
    </>
  );
}

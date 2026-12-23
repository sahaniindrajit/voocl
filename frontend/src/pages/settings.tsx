import { Page, Section } from "@/components/page";
import { About } from "@/components/settings/about";
import { HistorySettings } from "@/components/settings/history-settings";
import { MicrophonePicker } from "@/components/settings/microphone-picker";
import { ModeNeeds } from "@/components/settings/mode-needs";
import { ModePicker } from "@/components/settings/mode-picker";
import { ModelNames } from "@/components/settings/model-names";
import { Setting } from "@/components/settings/setting";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

export function SettingsPage() {
  const { settings, update } = useSettings();
  const countsInstalls = useCountsInstalls();
  const set = (changes: Partial<Settings>) => {
    update(changes).catch(reportError);
  };

  return (
    <Page title="Settings">
      <Section title="Transcription" hint="Who turns your speech into text.">
        <Setting name="Mode">
          <ModePicker />
        </Setting>
        <ModeNeeds />
        {settings.mode !== Mode.ModeLocal && (
          <Setting name="Models" hint="Leave a field empty to use the default.">
            <ModelNames />
          </Setting>
        )}
      </Section>

      <Section title="Shortcuts">
        <ShortcutSettings />
      </Section>

      <Section title="Dictation">
        <Setting name="Microphone">
          <MicrophonePicker />
        </Setting>
        <SwitchSetting
          name="Enter key"
          does="End with “press enter” to press it after the text, for example to send a message"
          on={settings.pressEnter}
          onChange={(pressEnter) => {
            set({ pressEnter });
          }}
        />
        <SwitchSetting
          name="Sounds"
          does="Play a short sound when recording starts and stops"
          on={settings.sounds}
          onChange={(sounds) => {
            set({ sounds });
          }}
        />
        <SwitchSetting
          name="Mute"
          does="Silence music and videos while you speak"
          on={settings.muteMedia}
          onChange={(muteMedia) => {
            set({ muteMedia });
          }}
        />
        <SwitchSetting
          name="Floating bar"
          does="Keep it on screen between dictations"
          on={settings.alwaysShowBar}
          onChange={(alwaysShowBar) => {
            set({ alwaysShowBar });
          }}
        />
      </Section>

      <Section title="App">
        <SwitchSetting
          name="Startup"
          does="Start Voocl when you sign in to your computer"
          on={settings.launchAtStartup}
          onChange={(launchAtStartup) => {
            set({ launchAtStartup });
          }}
        />
        {countsInstalls && (
          <SwitchSetting
            name="Install count"
            does="Once a day, tell Voocl’s makers that it’s in use: a random ID, its version and your operating system. Nothing else."
            on={settings.telemetry}
            onChange={(telemetry) => {
              set({ telemetry });
            }}
          />
        )}
        <Setting name="Keep history for">
          <HistorySettings />
        </Setting>
        <Setting name="About">
          <About />
        </Setting>
      </Section>
    </Page>
  );
}

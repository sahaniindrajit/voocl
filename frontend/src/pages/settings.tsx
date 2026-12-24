import {
  BroomIcon,
  ChartLineUpIcon,
  ClockCounterClockwiseIcon,
  type Icon,
  InfoIcon,
  KeyboardIcon,
  KeyReturnIcon,
  PaletteIcon,
  PowerIcon,
  SlidersHorizontalIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  WaveformIcon,
} from "@phosphor-icons/react";
import { useId } from "react";
import { useLocation, useParams } from "wouter";
import { card, Page, Section } from "@/components/page";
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
import { LineTabsList, LineTabsTrigger, Tabs, TabsContent } from "@/components/ui/segmented";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const tabs: [string, string, Icon][] = [
  ["general", "General", SlidersHorizontalIcon],
  ["shortcuts", "Shortcuts", KeyboardIcon],
  ["transcription", "Transcription", WaveformIcon],
  ["about", "About", InfoIcon],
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
        tabs={
          <LineTabsList
            aria-label="Settings"
            className="max-[30rem]:gap-4 max-[30rem]:[&_svg]:hidden"
          >
            {tabs.map(([key, name, Icon]) => (
              <LineTabsTrigger key={key} value={key}>
                <Icon aria-hidden="true" />
                {name}
              </LineTabsTrigger>
            ))}
          </LineTabsList>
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
      <Section title="Appearance" aside>
        <Setting icon={PaletteIcon} name="Theme" hint="System follows your computer">
          <ThemePicker />
        </Setting>
      </Section>
      <Section title="Dictation" aside>
        <MicrophoneSetting />
        <SwitchSetting
          icon={KeyReturnIcon}
          name="Voice command “press enter”"
          does="Ends your dictation with Enter, to send"
          on={settings.pressEnter}
          onChange={(pressEnter) => {
            set({ pressEnter });
          }}
        />
        <SwitchSetting
          icon={SpeakerHighIcon}
          name="Sounds"
          does="A soft tap when recording starts and stops"
          on={settings.sounds}
          onChange={(sounds) => {
            set({ sounds });
          }}
        />
        <SwitchSetting
          icon={SpeakerSlashIcon}
          name="Mute other sounds while dictating"
          does="Silences your speakers until you stop"
          on={settings.muteMedia}
          onChange={(muteMedia) => {
            set({ muteMedia });
          }}
        />
        <SwitchSetting
          icon={WaveformIcon}
          name="Floating bar"
          does="Keep it on screen between dictations"
          on={settings.alwaysShowBar}
          onChange={(alwaysShowBar) => {
            set({ alwaysShowBar });
          }}
        />
      </Section>
      <Section title="System" aside>
        <SwitchSetting
          icon={PowerIcon}
          name="Start at sign-in"
          does="Starts Voocl with your computer"
          on={settings.launchAtStartup}
          onChange={(launchAtStartup) => {
            set({ launchAtStartup });
          }}
        />
        {countsInstalls && (
          <SwitchSetting
            icon={ChartLineUpIcon}
            name="Count this install"
            does="Once a day: a random ID, the version and the OS, nothing else"
            on={settings.telemetry}
            onChange={(telemetry) => {
              set({ telemetry });
            }}
          />
        )}
      </Section>
      <Section title="History" aside>
        <Setting
          icon={ClockCounterClockwiseIcon}
          name="Keep dictations for"
          hint="Only the text, on this computer. Older ones are deleted."
          hintId={keepId}
        >
          <RetentionSelect hintId={keepId} />
        </Setting>
        <Setting
          icon={BroomIcon}
          name="Clear history"
          hint="Deletes every dictation. Usage totals stay."
        >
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
        hint="Who turns your speech into text. You speak English in every mode."
        bare
      >
        <ModePicker />
      </Section>
      {settings.mode !== Mode.ModeLocal && (
        <Disclosure label="Advanced" className="-mt-3">
          <div className={card}>
            <ModelNames />
          </div>
        </Disclosure>
      )}
    </>
  );
}

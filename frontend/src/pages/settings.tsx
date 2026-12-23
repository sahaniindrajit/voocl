import { ChevronRight } from "lucide-react";
import { Collapsible } from "radix-ui";
import { useLocation, useParams } from "wouter";
import { Page, Row, Section } from "@/components/page";
import { About } from "@/components/settings/about";
import { HistorySettings } from "@/components/settings/history-settings";
import { MicrophonePicker } from "@/components/settings/microphone-picker";
import { ModePicker } from "@/components/settings/mode-picker";
import { ModelNames } from "@/components/settings/model-names";
import { Setting } from "@/components/settings/setting";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
import { SwitchSetting } from "@/components/settings/switch-setting";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/segmented";
import { useCountsInstalls } from "@/hooks/use-counts-installs";
import { Mode, type Settings, useSettings } from "@/hooks/use-settings";
import { reportError } from "@/lib/report-error";

const tabs = [
  ["general", "General"],
  ["shortcuts", "Shortcuts"],
  ["transcription", "Transcription"],
  ["about", "About"],
] as const;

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
          <Section title="About Voocl">
            <About />
          </Section>
        </TabsContent>
      </Page>
    </Tabs>
  );
}

function General() {
  const { settings, update } = useSettings();
  const countsInstalls = useCountsInstalls();
  const set = (changes: Partial<Settings>) => {
    update(changes).catch(reportError);
  };
  return (
    <>
      <Section title="Dictation">
        <Setting name="Microphone" stacked>
          <MicrophonePicker />
        </Setting>
        <SwitchSetting
          name="Enter key"
          does="Say “press enter” at the end to send"
          on={settings.pressEnter}
          onChange={(pressEnter) => {
            set({ pressEnter });
          }}
        />
        <SwitchSetting
          name="Sounds"
          does="A soft tap when recording starts and stops"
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
          does="Start Voocl when you sign in"
          on={settings.launchAtStartup}
          onChange={(launchAtStartup) => {
            set({ launchAtStartup });
          }}
        />
        {countsInstalls && (
          <SwitchSetting
            name="Install count"
            does="Send a random ID, version and OS once a day. Nothing else."
            on={settings.telemetry}
            onChange={(telemetry) => {
              set({ telemetry });
            }}
          />
        )}
      </Section>
      <Section title="History">
        <Setting name="Keep dictations for" hint="Only the text, on this computer.">
          <HistorySettings />
        </Setting>
      </Section>
    </>
  );
}

function Transcription() {
  const { settings } = useSettings();
  return (
    <>
      <Section title="Mode" hint="Who turns your speech into text. Change it any time." bare>
        <ModePicker />
      </Section>
      {settings.mode !== Mode.ModeLocal && (
        <Collapsible.Root className="group/advanced">
          <Collapsible.Trigger className="-ml-1 flex h-8 items-center gap-1.5 rounded-md px-1 font-semibold text-ink">
            <ChevronRight
              className="size-4 text-pencil transition-transform group-data-[state=open]/advanced:rotate-90"
              aria-hidden="true"
            />
            Advanced
          </Collapsible.Trigger>
          <Collapsible.Content className="mt-2.5">
            <div className="rounded-lg border border-rule">
              <Row>
                <p className="mb-3 text-sm text-pencil">
                  The provider’s models. Leave a field empty to use the default.
                </p>
                <ModelNames />
              </Row>
            </div>
          </Collapsible.Content>
        </Collapsible.Root>
      )}
    </>
  );
}

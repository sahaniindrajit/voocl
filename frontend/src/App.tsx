import { Toaster } from "sonner";
import { Route, Router, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { AppShell } from "@/components/app-shell";
import { SettingsProvider } from "@/hooks/settings-provider";
import { useSettings } from "@/hooks/use-settings";
import { useTheme } from "@/hooks/use-theme";
import { DictionaryPage } from "@/pages/dictionary";
import { HistoryPage } from "@/pages/history";
import { OnboardingPage } from "@/pages/onboarding";
import { SettingsPage } from "@/pages/settings";
import { SnippetsPage } from "@/pages/snippets";
import { StylePage } from "@/pages/style";
import { UsagePage } from "@/pages/usage";

function App() {
  return (
    <SettingsProvider failed={(message) => <p className="p-6 text-live">{message}</p>}>
      <Pages />
      <Toaster
        position="bottom-right"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              "right-0 flex w-fit! items-center rounded-[11px] bg-ink px-4 py-2.5 text-md font-medium text-paper shadow-float",
          },
        }}
      />
    </SettingsProvider>
  );
}

function Pages() {
  const { settings } = useSettings();
  useTheme();
  if (!settings.onboardingDone) return <OnboardingPage />;
  return (
    <Router hook={useHashLocation}>
      <AppShell>
        <Switch>
          <Route path="/dictionary" component={DictionaryPage} />
          <Route path="/snippets" component={SnippetsPage} />
          <Route path="/style" component={StylePage} />
          <Route path="/usage" component={UsagePage} />
          <Route path="/settings/:tab?" component={SettingsPage} />
          <Route component={HistoryPage} />
        </Switch>
      </AppShell>
    </Router>
  );
}

export default App;

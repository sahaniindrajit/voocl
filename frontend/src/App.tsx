import { Toaster } from "sonner";
import { Route, Router, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { AppShell } from "@/components/app-shell";
import { SettingsProvider } from "@/hooks/settings-provider";
import { useSettings } from "@/hooks/use-settings";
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
              "right-0 flex w-fit! items-center rounded-md bg-ink px-4 py-2.5 text-base text-paper shadow-lg shadow-ink/10",
          },
        }}
      />
    </SettingsProvider>
  );
}

function Pages() {
  const { settings } = useSettings();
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

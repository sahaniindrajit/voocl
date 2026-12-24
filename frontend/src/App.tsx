import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Toaster } from "sonner";
import { Route, Router, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { AppShell } from "@/components/app-shell";
import { AppIconsProvider } from "@/hooks/app-icons-provider";
import { SettingsProvider } from "@/hooks/settings-provider";
import { type KeptForm, KeptFormsContext } from "@/hooks/use-kept-forms";
import { useSettings } from "@/hooks/use-settings";
import { useTheme } from "@/hooks/use-theme";
import { useUndoKey } from "@/hooks/use-undo-key";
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
      <AppIconsProvider>
        <Pages />
      </AppIconsProvider>
      <Toaster
        position="bottom-right"
        // Over the page but under menus and dialogs, so it never covers what was just opened.
        // It sets a font of its own otherwise.
        style={{ zIndex: 40, fontFamily: "var(--font-sans)" }}
        // Only the newest, since that's the one Ctrl+Z undoes; the one before it comes back after.
        visibleToasts={1}
        icons={{
          success: <CheckCircleIcon className="size-5 text-toast-ok" weight="fill" />,
          error: <WarningCircleIcon className="size-5 text-toast-live" weight="fill" />,
        }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              "right-0 flex w-fit! items-center gap-2.5 rounded-float bg-ink px-4 py-2.5 text-md font-medium text-paper shadow-float",
            actionButton:
              "-my-1 -mr-2 ml-2 h-7 shrink-0 whitespace-nowrap rounded-sm px-2.5 text-md font-semibold text-paper transition-colors hover:bg-paper/15",
          },
        }}
      />
    </SettingsProvider>
  );
}

function Pages() {
  const { settings } = useSettings();
  useTheme();
  useUndoKey();
  const [keptForms] = useState(() => new Map<string, KeptForm>());
  if (!settings.onboardingDone) return <OnboardingPage />;
  return (
    <KeptFormsContext value={keptForms}>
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
    </KeptFormsContext>
  );
}

export default App;

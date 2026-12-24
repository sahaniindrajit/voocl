import { CodeIcon, RocketLaunchIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Logo, Name } from "@/components/mark";
import { Section } from "@/components/page";
import { Setting } from "@/components/settings/setting";
import { VoiceBars } from "@/components/voice-bars";
import { Button } from "@/components/ui/button";
import { useUpdate } from "@/hooks/use-update";
import { useVersion } from "@/hooks/use-version";
import { openLink } from "@/lib/open-link";
import { reportError } from "@/lib/report-error";

const repository = "https://github.com/sahaniindrajit/voocl";

/** The version, privacy, links and credits. */
export function About() {
  return (
    <>
      <div
        data-theme="dark"
        className="relative mb-5 flex items-center gap-6 overflow-hidden rounded-lg bg-[#0c3b2f] px-8 py-9 text-ink"
      >
        <Logo className="relative size-18" />
        <div className="relative">
          <Name className="block h-8 w-auto" />
          <p className="mt-2.5 text-white/80 tabular-nums">
            Write with your voice, in any app · <VersionName />
          </p>
        </div>
        <VoiceBars className="absolute -right-3 h-40 gap-4 text-white/[0.07] [&>span]:w-5" />
      </div>
      <Section label="About Voocl">
        <UpdateSetting />
        <Setting
          icon={ShieldCheckIcon}
          name="Privacy"
          hint="Audio and text go only to the provider you choose. History stays here."
        >
          <Button
            variant="outline"
            onClick={() => {
              openLink(`${repository}/blob/main/docs/GUIDE.md#privacy`);
            }}
          >
            Read more
          </Button>
        </Setting>
        <Setting icon={CodeIcon} name="Source" hint="Free software under the GPL-3.0">
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                openLink(repository);
              }}
            >
              Source code
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                openLink(`${repository}/issues`);
              }}
            >
              Report a problem
            </Button>
          </div>
        </Setting>
      </Section>
      <p className="max-w-[60ch] text-sm text-pencil">
        Local speech recognition uses Parakeet TDT 0.6B v2 by NVIDIA, licensed under CC BY 4.0, and
        runs on sherpa-onnx.
      </p>
    </>
  );
}

function VersionName() {
  const version = useVersion();
  return version === undefined || version === "dev" ? "A local build" : `Version ${version}`;
}

/** Only while a new version is ready: what it is, and a button to install it. */
function UpdateSetting() {
  const update = useUpdate();
  if (update.version === "") return null;
  return (
    <Setting
      icon={RocketLaunchIcon}
      name="Update"
      hint={`Voocl ${update.version} is ready to install`}
    >
      <UpdateButton />
    </Setting>
  );
}

/** Installs a downloaded new version. Nothing while there's none. */
function UpdateButton() {
  const { version, restart } = useUpdate();
  const [restarting, setRestarting] = useState(false);
  if (version === "") return null;
  return (
    <Button
      disabled={restarting}
      onClick={() => {
        setRestarting(true);
        restart().catch((error: unknown) => {
          setRestarting(false);
          reportError(error);
        });
      }}
    >
      Restart to update
    </Button>
  );
}

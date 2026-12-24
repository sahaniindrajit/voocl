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
      <h2 className="sr-only">About Voocl</h2>
      <div className="mb-5 rounded-lg bg-stage">
        <div
          data-theme="dark"
          data-stage=""
          className="flex items-center gap-6 px-8 py-9 text-ink max-[30rem]:flex-wrap max-[30rem]:gap-4 max-[30rem]:px-5"
        >
          <Logo className="size-18" />
          <div className="mr-auto">
            <Name className="block h-8 w-auto" />
            <p className="mt-2.5 text-pencil tabular-nums">
              Write with your voice, in any app · <VersionName />
            </p>
          </div>
          <VoiceBars className="h-16 gap-1.5 @max-2xl:hidden [&>span]:w-2" />
        </div>
      </div>
      <Section label="About Voocl">
        <UpdateSetting />
        <Setting
          icon={ShieldCheckIcon}
          name="Privacy"
          hint="Audio and text go only to the provider you choose. History stays here."
        >
          <Button
            variant="secondary"
            aria-label="Read more about privacy"
            onClick={() => {
              openLink(`${repository}/blob/main/docs/GUIDE.md#privacy`);
            }}
          >
            Read more
          </Button>
        </Setting>
        <Setting icon={CodeIcon} name="Source" hint="Free software under the GPL-3.0">
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                openLink(repository);
              }}
            >
              Source code
            </Button>
            <Button
              variant="secondary"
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

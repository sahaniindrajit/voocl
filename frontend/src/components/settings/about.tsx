import { useState } from "react";
import { Logo, Name } from "@/components/mark";
import { Section } from "@/components/page";
import { Setting } from "@/components/settings/setting";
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
      {/*
       * 24 px under the tabs, a 40 px tile, 12 px gap, then the name 24 px high and, 4 px
       * under it, what Voocl does and its version: the two lines centered on the tile together.
       */}
      <div className="mt-6 mb-8 flex items-center gap-3">
        <Logo className="size-10" />
        <div>
          <Name className="block h-6 w-auto" />
          <p className="mt-1 text-md leading-5 text-pencil tabular-nums">
            Write with your voice, in any app · <VersionName />
          </p>
        </div>
      </div>
      <Section label="About Voocl">
        <UpdateSetting />
        <Setting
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
        <Setting name="Source" hint="Free software under the GPL-3.0">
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
    <Setting name="Update" hint={`Voocl ${update.version} is ready to install`}>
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

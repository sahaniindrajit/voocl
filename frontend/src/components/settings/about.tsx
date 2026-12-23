import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";
import { useVersion } from "@/hooks/use-version";
import { openLink } from "@/lib/open-link";

const links = [
  ["Source code", "https://github.com/sahaniindrajit/voocl"],
  ["Report a problem", "https://github.com/sahaniindrajit/voocl/issues"],
] as const;

/** The version, links and credits. */
export function About() {
  const version = useVersion();
  return (
    <div className="px-5 py-5">
      <div className="flex items-center gap-3">
        <Mark className="size-6 text-leaf" />
        <p className="font-semibold">
          {version === undefined || version === "dev" ? "Voocl" : `Voocl ${version}`}
        </p>
        <div className="ml-auto flex gap-4">
          {links.map(([name, url]) => (
            <Button
              key={name}
              variant="link"
              onClick={() => {
                openLink(url);
              }}
            >
              {name}
            </Button>
          ))}
        </div>
      </div>
      <p className="mt-3 max-w-[60ch] text-sm text-pencil">
        Free software under the GPL-3.0. Local speech recognition uses Parakeet TDT 0.6B v2 by
        NVIDIA, licensed under CC BY 4.0, and runs on sherpa-onnx.
      </p>
    </div>
  );
}

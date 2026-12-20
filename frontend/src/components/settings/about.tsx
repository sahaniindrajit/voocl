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
    <div className="py-1.5">
      <p className="flex flex-wrap items-baseline gap-x-4">
        <span>{version === undefined || version === "dev" ? "Voocl" : `Voocl ${version}`}</span>
        {links.map(([name, url]) => (
          <Button
            key={name}
            variant="quiet"
            onClick={() => {
              openLink(url);
            }}
          >
            {name}
          </Button>
        ))}
      </p>
      <p className="mt-1 text-sm text-pencil">
        Free software under the GPL-3.0. Local speech recognition uses Parakeet TDT 0.6B v2 by
        NVIDIA, licensed under CC BY 4.0, and runs on sherpa-onnx.
      </p>
    </div>
  );
}

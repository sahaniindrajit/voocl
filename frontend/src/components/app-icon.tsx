import { AppWindowIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { Logo } from "@/components/mark";
import { type AppLogo, appLook, appName } from "@/lib/apps";

const files = import.meta.glob<string>("../assets/apps/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** An app's or a provider's logo as it is, for next to its name: screen readers skip it. */
export function BrandLogo({ logo, mono = false, className }: AppLogo & { className?: string }) {
  return (
    <img
      src={files[`../assets/apps/${logo}.svg`]}
      alt=""
      draggable={false}
      className={cn("object-contain", mono && "dark:invert", className)}
    />
  );
}

type AppIconProps = {
  /** The app's name. Empty where it isn't known. */
  name: string;
  /** For its size: 28 px by default. */
  className?: string;
};

/**
 * An app as a small tile: its own logo, or its first letter on a color. The
 * app's name is always next to it, so it's hidden from screen readers.
 */
export function AppIcon({ name, className }: AppIconProps) {
  if (appName(name) === "Voocl") return <Logo className={cn("size-7", className)} />;
  const look = appLook(name);
  const tile = "grid size-7 shrink-0 place-items-center rounded-md";
  if ("logo" in look) {
    return (
      <span
        aria-hidden="true"
        data-picture=""
        className={cn(
          tile,
          "bg-white inset-ring inset-ring-outline dark:bg-raised dark:inset-ring-white/10",
          className,
        )}
      >
        <BrandLogo {...look} className="size-[70%]" />
      </span>
    );
  }
  const unknown = look.letter === "";
  return (
    <span
      aria-hidden="true"
      style={unknown ? undefined : { backgroundColor: look.color }}
      className={cn(
        tile,
        "text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] [&_svg]:size-[62%]",
        unknown && "bg-wash text-pencil",
        className,
      )}
    >
      {unknown ? (
        <AppWindowIcon weight="fill" />
      ) : (
        <span className="text-sm leading-none font-semibold">{look.letter}</span>
      )}
    </span>
  );
}

/** An app's own logo: a file in assets/apps, and whether it's all black, so it turns white in dark. */
export type AppLogo = { logo: string; mono?: boolean };

/**
 * The apps people dictate into most that have a logo here, by their name in
 * lower case, more specific ones first. A name that only looks like one of
 * them, such as "Codex" for VS Code, must not match: no logo is better than
 * another app's.
 */
const logos: [RegExp, string][] = [
  [/\bslack\b/, "slack"],
  [/\bdiscord\b/, "discord"],
  [/\bwhatsapp\b/, "whatsapp"],
  [/\btelegram\b/, "telegram"],
  [/\bmessenger\b/, "messenger"],
  [/^signal\b/, "signal"],
  [/\binstagram\b/, "instagram"],
  [/\blinkedin\b/, "linkedin"],
  [/\breddit\b/, "reddit"],
  [/^x$|\btwitter\b/, "x"],
  [/\bteams\b/, "teams"],
  [/^zoom\b/, "zoom"],
  [/^(google )?meet$/, "meet"],
  [/\bgmail\b/, "gmail"],
  [/\boutlook\b/, "outlook"],
  [/\bthunderbird\b/, "thunderbird"],
  [/^(microsoft )?word$|^winword\b/, "word"],
  [/^(microsoft )?excel\b/, "excel"],
  [/\bpowerpoint\b/, "powerpoint"],
  [/\bonenote\b/, "onenote"],
  [/^notion\b/, "notion"],
  [/\bobsidian\b/, "obsidian"],
  [/\b1password\b/, "onepassword"],
  [/^linear\b/, "linear"],
  [/\bjira\b/, "jira"],
  [/\basana\b/, "asana"],
  [/\btrello\b/, "trello"],
  [/\bclickup\b/, "clickup"],
  [/\btodoist\b/, "todoist"],
  [/\bbasecamp\b/, "basecamp"],
  [/\bairtable\b/, "airtable"],
  [/^miro\b/, "miro"],
  [/\bfigma\b/, "figma"],
  [/\bgithub copilot\b/, "githubcopilot"],
  [/\bgithub\b/, "github"],
  [/\bgitlab\b/, "gitlab"],
  [/\bvisual studio code\b|\bvs ?code\b|^code\b/, "vscode"],
  [/^cursor\b/, "cursor"],
  [/\bwindsurf\b/, "windsurf"],
  [/^zed\b/, "zed"],
  [/\bxcode\b/, "xcode"],
  [/^g?vim\b/, "vim"],
  [/\bsublime text\b/, "sublime"],
  [/\bintellij\b/, "intellij"],
  [/\bpycharm\b/, "pycharm"],
  [/\bwebstorm\b/, "webstorm"],
  [/\bgoland\b/, "goland"],
  [/\bphpstorm\b/, "phpstorm"],
  [/^(jetbrains )?rider\b/, "rider"],
  [/\bpowershell\b/, "powershell"],
  [/^warp\b/, "warp"],
  [/\bchatgpt\b|\bopenai\b|^codex\b/, "openai"],
  [/^claude\b/, "claude"],
  [/\bgemini\b/, "gemini"],
  [/\bperplexity\b/, "perplexity"],
  [/\bcopilot\b/, "copilot"],
  [/^(google )?chrome\b/, "chrome"],
  [/\bfirefox\b/, "firefox"],
  [/^(microsoft )?edge\b|^msedge\b/, "edge"],
  [/^safari\b/, "safari"],
  [/^brave\b/, "brave"],
  [/^arc\b/, "arc"],
  [/^opera\b/, "opera"],
  [/\bvivaldi\b/, "vivaldi"],
];

/** Every logo's file, without its ending. */
export const logoNames = logos.map(([, name]) => name);

/** Logos in black alone, which their makers also use in white. */
const mono = new Set([
  "basecamp",
  "cursor",
  "github",
  "githubcopilot",
  "instagram",
  "linear",
  "onepassword",
  "openai",
  "windsurf",
  "x",
  "zed",
]);

/** Colors for apps without a logo here. */
const others = ["#0e7a5c", "#8a5a12", "#7b4a9e", "#28708f", "#a3453f", "#57652a"];

/** How to draw an app: its logo, or its first letter on a color that's always the same. */
export function appLook(name: string): AppLogo | { letter: string; color: string } {
  const known = logos.find(([part]) => part.test(name.toLowerCase()))?.[1];
  if (known !== undefined) return { logo: known, mono: mono.has(known) };
  const letter = /[\p{L}\p{N}]/u.exec(name)?.[0].toUpperCase() ?? "";
  let sum = 0;
  for (const char of name) sum += char.codePointAt(0) ?? 0;
  return { letter, color: others[sum % others.length] ?? "#0e7a5c" };
}

/**
 * An app's name as people say it: without the maker's name in front, what some
 * apps put after a dash, and the ends of file names, such as "WhatsApp.Root"
 * and "herdr-app". A name in small letters gets a capital.
 */
export function appName(name: string): string {
  const short = name.split(/\s[-–—|]\s/)[0]?.trim() ?? "";
  const bare = short.replace(/^(Microsoft|Google|Mozilla|JetBrains)\s+(?=\S)/, "");
  const names: Record<string, string> = {
    "Visual Studio Code": "VS Code",
    // What Voocl called itself on Windows up to 0.1.3, still in the history.
    "Open-source BYOK voice dictation": "Voocl",
  };
  if (names[bare] !== undefined) return names[bare];
  if (bare === "") return name;
  const plain = bare.replace(/(?<=\S)(\.(exe|root)|[-_]app)$/i, "");
  return plain === plain.toLowerCase() ? plain.charAt(0).toUpperCase() + plain.slice(1) : plain;
}

/** Words in an app, under the name people say. */
type AppWords = { name: string; words: number };

/**
 * The apps with the most words, and what the others add up to. Names that are
 * the same to people, such as "Chrome" and "Google Chrome", are one app.
 */
export function topApps(
  apps: AppWords[],
  most: number,
): { shown: (AppWords & { percent: number })[]; rest: { apps: number; words: number } } {
  const byName = new Map<string, number>();
  for (const { name, words } of apps) {
    const short = appName(name);
    byName.set(short, (byName.get(short) ?? 0) + words);
  }
  const all = [...byName]
    .map(([name, words]) => ({ name, words }))
    .sort((a, b) => b.words - a.words);
  const percents = percentsOf(all.map((a) => a.words));
  const others = all.slice(most);
  return {
    shown: all.slice(0, most).map((a, i) => ({ ...a, percent: percents[i] ?? 0 })),
    rest: { apps: others.length, words: others.reduce((sum, a) => sum + a.words, 0) },
  };
}

/** Each part of the whole in whole percent, rounded so together they're 100. */
function percentsOf(parts: number[]): number[] {
  const total = parts.reduce((sum, p) => sum + p, 0);
  if (total === 0) return parts.map(() => 0);
  const exact = parts.map((p) => (p / total) * 100);
  const percents = exact.map(Math.floor);
  const left = 100 - percents.reduce((sum, p) => sum + p, 0);
  // What rounding down leaves over goes to those that lost the most.
  const lost = (i: number) => (exact[i] ?? 0) % 1;
  const most = exact.map((_, i) => i).sort((a, b) => lost(b) - lost(a));
  for (const i of most.slice(0, left)) percents[i] = (percents[i] ?? 0) + 1;
  return percents;
}

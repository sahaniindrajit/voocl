import {
  ArticleIcon,
  BrowserIcon,
  ChatCircleTextIcon,
  CodeIcon,
  CursorIcon,
  DiscordLogoIcon,
  EnvelopeSimpleIcon,
  FigmaLogoIcon,
  GithubLogoIcon,
  GitlabLogoIcon,
  GoogleChromeLogoIcon,
  type Icon,
  InstagramLogoIcon,
  KanbanIcon,
  LinkedinLogoIcon,
  MessengerLogoIcon,
  MicrosoftExcelLogoIcon,
  MicrosoftOutlookLogoIcon,
  MicrosoftPowerpointLogoIcon,
  MicrosoftTeamsLogoIcon,
  MicrosoftWordLogoIcon,
  NotebookIcon,
  NotionLogoIcon,
  OpenAiLogoIcon,
  SlackLogoIcon,
  SparkleIcon,
  TelegramLogoIcon,
  TerminalWindowIcon,
  VideoCameraIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react";

/** How an app is drawn: a white glyph on a tile in the app's own color. */
export type AppLook = {
  icon: Icon;
  color: string;
  /** Drawn as lines, for a glyph that closes up when it's filled. */
  lines?: boolean;
};

/**
 * The apps people dictate into most, by a part of their name, more specific
 * ones first. White on every color is 3:1 or more.
 */
const looks: [RegExp, AppLook][] = [
  [/slack/, { icon: SlackLogoIcon, color: "#5b2a5e", lines: true }],
  [/discord/, { icon: DiscordLogoIcon, color: "#5865f2" }],
  [/whatsapp/, { icon: WhatsappLogoIcon, color: "#128c5a" }],
  [/telegram/, { icon: TelegramLogoIcon, color: "#1f87c0" }],
  [/messenger/, { icon: MessengerLogoIcon, color: "#7a3ff2" }],
  [/instagram/, { icon: InstagramLogoIcon, color: "#c13584" }],
  [/linkedin/, { icon: LinkedinLogoIcon, color: "#0a66c2" }],
  [/\bteams\b/, { icon: MicrosoftTeamsLogoIcon, color: "#5b5fc7" }],
  [/outlook/, { icon: MicrosoftOutlookLogoIcon, color: "#0f6cbd" }],
  [/gmail|thunderbird|\bspark\b|mail/, { icon: EnvelopeSimpleIcon, color: "#c5392f" }],
  [/excel|sheets/, { icon: MicrosoftExcelLogoIcon, color: "#1b7a43" }],
  [/powerpoint|slides/, { icon: MicrosoftPowerpointLogoIcon, color: "#c24a26" }],
  [/\bword\b/, { icon: MicrosoftWordLogoIcon, color: "#2158b5" }],
  [/notion/, { icon: NotionLogoIcon, color: "#2f3437" }],
  [/obsidian|onenote|evernote|\bbear\b|notes/, { icon: NotebookIcon, color: "#7a4fd0" }],
  [/docs|notepad|textedit|gedit|writer/, { icon: ArticleIcon, color: "#3b6fd4" }],
  [/jira|asana|trello|clickup/, { icon: KanbanIcon, color: "#2f6bd8" }],
  [/github/, { icon: GithubLogoIcon, color: "#30363d" }],
  [/gitlab/, { icon: GitlabLogoIcon, color: "#c8431b" }],
  [/figma/, { icon: FigmaLogoIcon, color: "#8a45e6" }],
  [/chatgpt|openai|codex/, { icon: OpenAiLogoIcon, color: "#2b2f2e" }],
  [/claude|gemini|perplexity|copilot/, { icon: SparkleIcon, color: "#b5583a" }],
  [/cursor|windsurf/, { icon: CursorIcon, color: "#26292b" }],
  [
    /terminal|powershell|warp|iterm|console|konsole|\bcmd\b/,
    { icon: TerminalWindowIcon, color: "#3a4441" },
  ],
  [
    /code|\bzed\b|intellij|pycharm|webstorm|goland|xcode|vim|studio|sublime/,
    { icon: CodeIcon, color: "#1f74bf" },
  ],
  [/\bzoom|\bmeet\b/, { icon: VideoCameraIcon, color: "#2d6be0" }],
  [/chrome|chromium/, { icon: GoogleChromeLogoIcon, color: "#2f6fdd" }],
  [
    /firefox|edge|safari|brave|\barc\b|\bopera\b|vivaldi|browser/,
    { icon: BrowserIcon, color: "#1a7f8e" },
  ],
  [/signal|messages|chat/, { icon: ChatCircleTextIcon, color: "#3a63d8" }],
];

/** Colors for apps without a look of their own. */
const others = ["#0e7a5c", "#8a5a12", "#7b4a9e", "#28708f", "#a3453f", "#57652a"];

/** How to draw an app: a known one's look, or its first letter on a color that's always the same. */
export function appLook(name: string): AppLook | { letter: string; color: string } {
  if (/\blinear\b/i.test(name)) return { letter: "L", color: "#5e6ad2" };
  const known = looks.find(([part]) => part.test(name.toLowerCase()));
  if (known !== undefined) return known[1];
  const letter = /[\p{L}\p{N}]/u.exec(name)?.[0].toUpperCase() ?? "";
  let sum = 0;
  for (const char of name) sum += char.codePointAt(0) ?? 0;
  return { letter, color: others[sum % others.length] ?? "#0e7a5c" };
}

/**
 * An app's name as people say it: without the maker's name in front, and
 * without what some apps put after a dash.
 */
export function appName(name: string): string {
  const short = name.split(/\s[-–—|]\s/)[0]?.trim() ?? "";
  const bare = short.replace(/^(Microsoft|Google|Mozilla|JetBrains)\s+(?=\S)/, "");
  const names: Record<string, string> = { "Visual Studio Code": "VS Code" };
  return names[bare] ?? (bare === "" ? name : bare);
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
): { shown: AppWords[]; rest: { apps: number; words: number } } {
  const byName = new Map<string, number>();
  for (const { name, words } of apps) {
    const short = appName(name);
    byName.set(short, (byName.get(short) ?? 0) + words);
  }
  const all = [...byName]
    .map(([name, words]) => ({ name, words }))
    .sort((a, b) => b.words - a.words);
  const others = all.slice(most);
  return {
    shown: all.slice(0, most),
    rest: { apps: others.length, words: others.reduce((sum, a) => sum + a.words, 0) },
  };
}

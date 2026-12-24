import { Mode } from "@/hooks/use-settings";

type TrySentence = {
  /** As you'd say it. */
  say: string;
  /** As Voocl writes it in the Clean style. */
  result: string;
  /** What to look for, in the setup's last step. */
  watch: string;
};

const correction: TrySentence = {
  say: "Um, can we move the call to Tuesday, no wait, Thursday?",
  result: "Can we move the call to Thursday?",
  watch: "Watch the “um” and the correction disappear.",
};

/** With an AI mode, also a split, which takes understanding. */
const sentences: [TrySentence, ...TrySentence[]] = [
  correction,
  {
    say: "Remind me to send the report on Friday, uh, and to book a table for four.",
    result: "Remind me to send the report on Friday and to book a table for four.",
    watch: "Watch the “uh” disappear.",
  },
  {
    say: "Hey Sam, so, thanks for your help today, the new design looks great.",
    result: "Hey Sam, thanks for your help today. The new design looks great.",
    watch: "Watch the “so” disappear and the sentence split in two.",
  },
];

/** In Local mode, only what fixed rules can clean (internal/cleanup tests these). */
const localSentences: [TrySentence, ...TrySentence[]] = [
  correction,
  {
    say: "Remind me to send the uh the report before breakfast, scratch that, before lunch.",
    result: "Remind me to send the report before lunch.",
    watch: "Watch the “uh” and what you scratched disappear.",
  },
];

/** Sentences to try: on Home before the first dictation, and in the setup's last step. */
export const trySentences = (mode: Mode) => (mode === Mode.ModeLocal ? localSentences : sentences);

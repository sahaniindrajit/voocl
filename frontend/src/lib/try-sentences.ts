import { Mode } from "@/hooks/use-settings";

type TrySentence = {
  /** As you'd say it. */
  say: string;
  /** As Voocl writes it in the Clean style. */
  result: string;
  /** What to look for, in the setup's last step. */
  watch: string;
};

/** With an AI mode, also a correction and a split, which take understanding. */
const sentences: [TrySentence, ...TrySentence[]] = [
  {
    say: "Um, can we move the call to Tuesday, no wait, Thursday?",
    result: "Can we move the call to Thursday?",
    watch: "Watch the “um” and the correction disappear.",
  },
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
  {
    say: "Um, can we we move the call to uh Thursday?",
    result: "Can we move the call to Thursday?",
    watch: "Watch the “um”, the “uh” and the second “we” disappear.",
  },
  {
    say: "Remind me to send the the report on Friday, uh, before lunch.",
    result: "Remind me to send the report on Friday, before lunch.",
    watch: "Watch the “uh” and the second “the” disappear.",
  },
];

/** Sentences to try: on Home before the first dictation, and in the setup's last step. */
export const trySentences = (mode: Mode) => (mode === Mode.ModeLocal ? localSentences : sentences);

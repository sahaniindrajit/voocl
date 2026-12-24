/**
 * Sentences to try, as you'd say them and as Voocl writes them in the Clean
 * style: on Home before the first dictation, and in the setup's last step,
 * where watch says what to look for.
 */
export const trySentences = [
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
] as const;

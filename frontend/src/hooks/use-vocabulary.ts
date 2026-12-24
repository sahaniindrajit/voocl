import { Vocabulary } from "@bindings/services";
import { useLoaded } from "./use-loaded";

/** A line of the dictionary or the snippets: what's said and what's written. */
export type Entry = { id: number; said: string; written: string };

type Source = {
  list: () => Promise<Entry[]>;
  save: (entry: Entry) => Promise<unknown>;
  remove: (id: number) => Promise<void>;
};

export const dictionary: Source = {
  list: async () =>
    ((await Vocabulary.Words()) ?? []).map((w) => ({
      id: w.id,
      said: w.soundsLike,
      written: w.word,
    })),
  save: (e) => Vocabulary.SaveWord({ id: e.id, word: e.written, soundsLike: e.said }),
  remove: (id) => Vocabulary.DeleteWord(id),
};

export const snippets: Source = {
  list: async () =>
    ((await Vocabulary.Snippets()) ?? []).map((s) => ({
      id: s.id,
      said: s.trigger,
      written: s.replacement,
    })),
  save: (e) => Vocabulary.SaveSnippet({ id: e.id, trigger: e.said, replacement: e.written }),
  remove: (id) => Vocabulary.DeleteSnippet(id),
};

/** The entries of the dictionary or the snippets, and functions to change them. */
export function useVocabulary(source: Source) {
  const { data, error, reload } = useLoaded(source.list);
  return {
    entries: data,
    error,
    retry: () => void reload(),
    save: async (entry: Entry) => {
      await source.save(entry);
      await reload();
    },
    remove: async (id: number) => {
      await source.remove(id);
      await reload();
    },
  };
}

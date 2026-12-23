import { Account } from "@/hooks/use-settings";

/** The providers whose keys Voocl keeps, and where to get one. */
export const accounts = {
  [Account.OpenAI]: {
    name: "OpenAI",
    page: "https://platform.openai.com/api-keys",
    create: "Create new secret key",
  },
  [Account.Anthropic]: {
    name: "Anthropic",
    page: "https://platform.claude.com/settings/keys",
    create: "Create Key",
  },
};

export type KeyAccount = keyof typeof accounts;

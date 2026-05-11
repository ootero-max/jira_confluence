"use client";

import { create } from "zustand";

interface State {
  loaded: boolean;
  openaiKey: boolean;
  atlassianBaseUrl: boolean;
  atlassianEmail: boolean;
  atlassianApiToken: boolean;
  load: () => Promise<void>;
}

export const useServerEnv = create<State>((set, get) => ({
  loaded: false,
  openaiKey: false,
  atlassianBaseUrl: false,
  atlassianEmail: false,
  atlassianApiToken: false,
  load: async () => {
    if (get().loaded) return;
    try {
      const res = await fetch("/api/config", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      set({
        loaded: true,
        openaiKey: !!data.openaiKey,
        atlassianBaseUrl: !!data.atlassianBaseUrl,
        atlassianEmail: !!data.atlassianEmail,
        atlassianApiToken: !!data.atlassianApiToken,
      });
    } catch {
      // Network error -> leave flags false; UI shows full fields.
      set({ loaded: true });
    }
  },
}));

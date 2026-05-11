"use client";

import { create } from "zustand";
import type {
  Epic,
  EpicMatch,
  JiraCredentials,
  JiraProject,
  ParseIssue,
  Priority,
  PushResultItem,
  StoryMatch,
} from "@/lib/types";

export type Step = "import" | "review" | "connect" | "confirm" | "results";

export const STEPS: { id: Step; label: string }[] = [
  { id: "import", label: "Import" },
  { id: "review", label: "Review" },
  { id: "connect", label: "Connect" },
  { id: "confirm", label: "Confirm" },
  { id: "results", label: "Results" },
];

type DedupStatus = "idle" | "checking" | "ready" | "error";

interface State {
  step: Step;
  epics: Epic[];
  parseIssues: ParseIssue[];
  credentials: JiraCredentials;
  projects: JiraProject[];
  selectedProjectKey: string | null;
  pushResults: PushResultItem[];
  pushing: boolean;
  pushStartedAt: number | null;
  pushFinishedAt: number | null;

  // Dedup
  skipDuplicates: boolean;
  dedupStatus: DedupStatus;
  dedupError: string | null;
  dedupForProjectKey: string | null;
  epicMatches: EpicMatch[];
  storyMatches: StoryMatch[];

  setStep: (s: Step) => void;
  setParsed: (epics: Epic[], issues: ParseIssue[]) => void;
  updateEpic: (id: string, patch: Partial<Omit<Epic, "id" | "stories">>) => void;
  updateStory: (
    epicId: string,
    storyId: string,
    patch: Partial<{
      summary: string;
      userStory: string;
      requirements: string;
      acceptanceCriteria: string;
      priority: Priority;
      labels: string[];
    }>,
  ) => void;
  removeStory: (epicId: string, storyId: string) => void;
  removeEpic: (epicId: string) => void;
  setCredentials: (c: Partial<JiraCredentials>) => void;
  setProjects: (p: JiraProject[]) => void;
  setSelectedProjectKey: (key: string | null) => void;
  setPushResults: (r: PushResultItem[]) => void;
  patchPushResult: (localId: string, patch: Partial<PushResultItem>) => void;
  setPushing: (v: boolean) => void;
  setPushStartedAt: (ts: number | null) => void;
  setPushFinishedAt: (ts: number | null) => void;

  setSkipDuplicates: (v: boolean) => void;
  setDedup: (args: {
    status: DedupStatus;
    error?: string | null;
    epicMatches?: EpicMatch[];
    storyMatches?: StoryMatch[];
    forProjectKey?: string | null;
  }) => void;
  clearDedup: () => void;
  reset: () => void;
}

const initialCreds: JiraCredentials = { baseUrl: "", email: "", apiToken: "" };

export const useAppStore = create<State>((set) => ({
  step: "import",
  epics: [],
  parseIssues: [],
  credentials: initialCreds,
  projects: [],
  selectedProjectKey: null,
  pushResults: [],
  pushing: false,
  pushStartedAt: null,
  pushFinishedAt: null,

  skipDuplicates: true,
  dedupStatus: "idle",
  dedupError: null,
  dedupForProjectKey: null,
  epicMatches: [],
  storyMatches: [],

  setStep: (s) => set({ step: s }),
  setParsed: (epics, issues) => set({ epics, parseIssues: issues }),
  updateEpic: (id, patch) =>
    set((state) => ({
      epics: state.epics.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    })),
  updateStory: (epicId, storyId, patch) =>
    set((state) => ({
      epics: state.epics.map((e) =>
        e.id === epicId
          ? { ...e, stories: e.stories.map((s) => (s.id === storyId ? { ...s, ...patch } : s)) }
          : e,
      ),
    })),
  removeStory: (epicId, storyId) =>
    set((state) => ({
      epics: state.epics.map((e) =>
        e.id === epicId ? { ...e, stories: e.stories.filter((s) => s.id !== storyId) } : e,
      ),
    })),
  removeEpic: (epicId) =>
    set((state) => ({ epics: state.epics.filter((e) => e.id !== epicId) })),
  setCredentials: (c) =>
    set((state) => ({ credentials: { ...state.credentials, ...c } })),
  setProjects: (p) => set({ projects: p }),
  setSelectedProjectKey: (key) => set({ selectedProjectKey: key }),
  setPushResults: (r) => set({ pushResults: r }),
  patchPushResult: (localId, patch) =>
    set((state) => ({
      pushResults: state.pushResults.map((r) =>
        r.localId === localId ? { ...r, ...patch } : r,
      ),
    })),
  setPushing: (v) => set({ pushing: v }),
  setPushStartedAt: (ts) => set({ pushStartedAt: ts }),
  setPushFinishedAt: (ts) => set({ pushFinishedAt: ts }),
  setSkipDuplicates: (v) => set({ skipDuplicates: v }),
  setDedup: (args) =>
    set((state) => ({
      dedupStatus: args.status,
      dedupError: args.error ?? null,
      epicMatches: args.epicMatches ?? state.epicMatches,
      storyMatches: args.storyMatches ?? state.storyMatches,
      dedupForProjectKey:
        args.forProjectKey === undefined ? state.dedupForProjectKey : args.forProjectKey,
    })),
  clearDedup: () =>
    set({
      dedupStatus: "idle",
      dedupError: null,
      epicMatches: [],
      storyMatches: [],
      dedupForProjectKey: null,
    }),
  reset: () =>
    set({
      step: "import",
      epics: [],
      parseIssues: [],
      projects: [],
      selectedProjectKey: null,
      pushResults: [],
      pushing: false,
      pushStartedAt: null,
      pushFinishedAt: null,
      dedupStatus: "idle",
      dedupError: null,
      epicMatches: [],
      storyMatches: [],
      dedupForProjectKey: null,
    }),
}));

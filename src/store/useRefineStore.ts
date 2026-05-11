"use client";

import { create } from "zustand";
import type {
  Epic,
  JiraProject,
  Priority,
  PushResultItem,
  Story,
} from "@/lib/types";

export type RefineStep =
  | "import"
  | "refine"
  | "review"
  | "connect"
  | "confirm"
  | "results";

export const REFINE_STEPS: { id: RefineStep; label: string }[] = [
  { id: "import", label: "Ideas" },
  { id: "refine", label: "Refine" },
  { id: "review", label: "Review" },
  { id: "connect", label: "Connect" },
  { id: "confirm", label: "Confirm" },
  { id: "results", label: "Results" },
];

export type InputMode = "freeform" | "rough-list";

export type EpicLinkage = "ai-organize" | "existing-epic";

export interface ExistingEpicOption {
  key: string;
  summary: string;
}

interface State {
  step: RefineStep;

  // Import
  inputMode: InputMode;
  rawInput: string;

  // Refine (AI)
  openaiKey: string;
  extraInstructions: string;
  refining: boolean;
  refineError: string | null;

  // Output of AI
  epics: Epic[];

  // Connect
  projects: JiraProject[];
  selectedProjectKey: string | null;
  epicLinkage: EpicLinkage;
  existingEpics: ExistingEpicOption[];
  existingEpicsLoaded: boolean;
  selectedExistingEpicKey: string | null;

  // Push
  pushResults: PushResultItem[];
  pushing: boolean;
  pushStartedAt: number | null;
  pushFinishedAt: number | null;

  setStep: (s: RefineStep) => void;

  setInputMode: (m: InputMode) => void;
  setRawInput: (s: string) => void;

  setOpenaiKey: (k: string) => void;
  setExtraInstructions: (s: string) => void;
  setRefining: (v: boolean) => void;
  setRefineError: (e: string | null) => void;

  setEpics: (e: Epic[]) => void;
  addEpic: (e: Epic) => void;
  updateEpic: (id: string, patch: Partial<Omit<Epic, "id" | "stories">>) => void;
  removeEpic: (id: string) => void;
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
  addStory: (epicId: string) => void;

  setProjects: (p: JiraProject[]) => void;
  setSelectedProjectKey: (k: string | null) => void;
  setEpicLinkage: (l: EpicLinkage) => void;
  setExistingEpics: (e: ExistingEpicOption[]) => void;
  setExistingEpicsLoaded: (v: boolean) => void;
  setSelectedExistingEpicKey: (k: string | null) => void;

  setPushResults: (r: PushResultItem[]) => void;
  patchPushResult: (localId: string, patch: Partial<PushResultItem>) => void;
  setPushing: (v: boolean) => void;
  setPushStartedAt: (ts: number | null) => void;
  setPushFinishedAt: (ts: number | null) => void;

  reset: () => void;
}

let counter = 0;
function nid(prefix: string): string {
  counter++;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

const emptyStory = (): Story => ({
  id: nid("s"),
  summary: "",
  userStory: "",
  requirements: "",
  acceptanceCriteria: "",
  priority: "Medium",
  labels: [],
});

export const useRefineStore = create<State>((set) => ({
  step: "import",

  inputMode: "freeform",
  rawInput: "",

  openaiKey: "",
  extraInstructions: "",
  refining: false,
  refineError: null,

  epics: [],

  projects: [],
  selectedProjectKey: null,
  epicLinkage: "ai-organize",
  existingEpics: [],
  existingEpicsLoaded: false,
  selectedExistingEpicKey: null,

  pushResults: [],
  pushing: false,
  pushStartedAt: null,
  pushFinishedAt: null,

  setStep: (s) => set({ step: s }),

  setInputMode: (m) => set({ inputMode: m }),
  setRawInput: (s) => set({ rawInput: s }),

  setOpenaiKey: (k) => set({ openaiKey: k }),
  setExtraInstructions: (s) => set({ extraInstructions: s }),
  setRefining: (v) => set({ refining: v }),
  setRefineError: (e) => set({ refineError: e }),

  setEpics: (e) => set({ epics: e }),
  addEpic: (e) =>
    set((state) => ({ epics: [...state.epics, e] })),
  updateEpic: (id, patch) =>
    set((state) => ({
      epics: state.epics.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    })),
  removeEpic: (id) =>
    set((state) => ({ epics: state.epics.filter((e) => e.id !== id) })),
  updateStory: (epicId, storyId, patch) =>
    set((state) => ({
      epics: state.epics.map((e) =>
        e.id === epicId
          ? {
              ...e,
              stories: e.stories.map((s) =>
                s.id === storyId ? { ...s, ...patch } : s,
              ),
            }
          : e,
      ),
    })),
  removeStory: (epicId, storyId) =>
    set((state) => ({
      epics: state.epics.map((e) =>
        e.id === epicId
          ? { ...e, stories: e.stories.filter((s) => s.id !== storyId) }
          : e,
      ),
    })),
  addStory: (epicId) =>
    set((state) => ({
      epics: state.epics.map((e) =>
        e.id === epicId ? { ...e, stories: [...e.stories, emptyStory()] } : e,
      ),
    })),

  setProjects: (p) => set({ projects: p }),
  setSelectedProjectKey: (k) =>
    set({
      selectedProjectKey: k,
      existingEpics: [],
      existingEpicsLoaded: false,
      selectedExistingEpicKey: null,
    }),
  setEpicLinkage: (l) => set({ epicLinkage: l }),
  setExistingEpics: (e) => set({ existingEpics: e }),
  setExistingEpicsLoaded: (v) => set({ existingEpicsLoaded: v }),
  setSelectedExistingEpicKey: (k) => set({ selectedExistingEpicKey: k }),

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

  reset: () =>
    set({
      step: "import",
      inputMode: "freeform",
      rawInput: "",
      openaiKey: "",
      extraInstructions: "",
      refining: false,
      refineError: null,
      epics: [],
      projects: [],
      selectedProjectKey: null,
      epicLinkage: "ai-organize",
      existingEpics: [],
      existingEpicsLoaded: false,
      selectedExistingEpicKey: null,
      pushResults: [],
      pushing: false,
      pushStartedAt: null,
      pushFinishedAt: null,
    }),
}));

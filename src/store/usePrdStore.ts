"use client";

import { create } from "zustand";
import type {
  ConfluencePushItem,
  ConfluenceSpace,
  DocPage,
  Epic,
  ParseIssue,
} from "@/lib/types";

export type PrdStep =
  | "import"
  | "generate"
  | "review"
  | "connect"
  | "confirm"
  | "results";

export const PRD_STEPS: { id: PrdStep; label: string }[] = [
  { id: "import", label: "Import" },
  { id: "generate", label: "Generate" },
  { id: "review", label: "Review" },
  { id: "connect", label: "Connect" },
  { id: "confirm", label: "Confirm" },
  { id: "results", label: "Results" },
];

export type GenStatus = "pending" | "generating" | "success" | "error";

export interface EpicGenStatus {
  epicId: string;
  name: string;
  status: GenStatus;
  error?: string;
}

interface State {
  step: PrdStep;

  // Import
  epics: Epic[];
  parseIssues: ParseIssue[];

  // Generate
  openaiKey: string;
  extraInstructions: string;
  generating: boolean;
  genError: string | null;
  genStatuses: EpicGenStatus[];

  // Generated pages
  pages: DocPage[];

  // Connect (Confluence)
  spaces: ConfluenceSpace[];
  spacesLoaded: boolean;
  selectedSpaceId: string | null;
  parentPageId: string;

  // Push
  pushResults: ConfluencePushItem[];
  pushing: boolean;
  pushStartedAt: number | null;
  pushFinishedAt: number | null;

  setStep: (s: PrdStep) => void;

  setParsed: (epics: Epic[], issues: ParseIssue[]) => void;

  setOpenaiKey: (k: string) => void;
  setExtraInstructions: (s: string) => void;
  setGenerating: (v: boolean) => void;
  setGenError: (e: string | null) => void;
  setGenStatuses: (s: EpicGenStatus[]) => void;
  patchGenStatus: (epicId: string, patch: Partial<EpicGenStatus>) => void;

  setPages: (p: DocPage[]) => void;
  upsertPageForEpic: (epicId: string, title: string, body: string) => void;
  updatePage: (id: string, patch: Partial<Omit<DocPage, "id">>) => void;
  removePage: (id: string) => void;

  setSpaces: (s: ConfluenceSpace[]) => void;
  setSpacesLoaded: (v: boolean) => void;
  setSelectedSpaceId: (id: string | null) => void;
  setParentPageId: (id: string) => void;

  setPushResults: (r: ConfluencePushItem[]) => void;
  patchPushResult: (localId: string, patch: Partial<ConfluencePushItem>) => void;
  setPushing: (v: boolean) => void;
  setPushStartedAt: (ts: number | null) => void;
  setPushFinishedAt: (ts: number | null) => void;

  reset: () => void;
  resetGeneration: () => void;
}

// Stable id per epic so re-generation overwrites instead of duplicating.
function pageIdForEpic(epicId: string): string {
  return `prd-${epicId}`;
}

export const usePrdStore = create<State>((set) => ({
  step: "import",

  epics: [],
  parseIssues: [],

  openaiKey: "",
  extraInstructions: "",
  generating: false,
  genError: null,
  genStatuses: [],

  pages: [],

  spaces: [],
  spacesLoaded: false,
  selectedSpaceId: null,
  parentPageId: "",

  pushResults: [],
  pushing: false,
  pushStartedAt: null,
  pushFinishedAt: null,

  setStep: (s) => set({ step: s }),

  setParsed: (epics, issues) =>
    set({ epics, parseIssues: issues, pages: [], genStatuses: [] }),

  setOpenaiKey: (k) => set({ openaiKey: k }),
  setExtraInstructions: (s) => set({ extraInstructions: s }),
  setGenerating: (v) => set({ generating: v }),
  setGenError: (e) => set({ genError: e }),
  setGenStatuses: (statuses) => set({ genStatuses: statuses }),
  patchGenStatus: (epicId, patch) =>
    set((state) => ({
      genStatuses: state.genStatuses.map((s) =>
        s.epicId === epicId ? { ...s, ...patch } : s,
      ),
    })),

  setPages: (p) => set({ pages: p }),
  upsertPageForEpic: (epicId, title, body) =>
    set((state) => {
      const id = pageIdForEpic(epicId);
      const existing = state.pages.find((p) => p.id === id);
      if (existing) {
        return {
          pages: state.pages.map((p) =>
            p.id === id ? { ...p, title, body } : p,
          ),
        };
      }
      return { pages: [...state.pages, { id, title, body }] };
    }),
  updatePage: (id, patch) =>
    set((state) => ({
      pages: state.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
  removePage: (id) =>
    set((state) => ({ pages: state.pages.filter((p) => p.id !== id) })),

  setSpaces: (s) => set({ spaces: s }),
  setSpacesLoaded: (v) => set({ spacesLoaded: v }),
  setSelectedSpaceId: (id) => set({ selectedSpaceId: id }),
  setParentPageId: (id) => set({ parentPageId: id }),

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

  resetGeneration: () =>
    set({
      pages: [],
      genStatuses: [],
      genError: null,
      generating: false,
    }),

  reset: () =>
    set({
      step: "import",
      epics: [],
      parseIssues: [],
      openaiKey: "",
      extraInstructions: "",
      generating: false,
      genError: null,
      genStatuses: [],
      pages: [],
      spaces: [],
      spacesLoaded: false,
      selectedSpaceId: null,
      parentPageId: "",
      pushResults: [],
      pushing: false,
      pushStartedAt: null,
      pushFinishedAt: null,
    }),
}));

export { pageIdForEpic };

"use client";

import { create } from "zustand";
import type {
  ConfluencePushItem,
  ConfluenceSpace,
  DocPage,
  SplitMode,
} from "@/lib/types";

export type ConfluenceStep =
  | "import"
  | "split"
  | "review"
  | "connect"
  | "confirm"
  | "results";

export const CONFLUENCE_STEPS: { id: ConfluenceStep; label: string }[] = [
  { id: "import", label: "Document" },
  { id: "split", label: "Split" },
  { id: "review", label: "Review" },
  { id: "connect", label: "Connect" },
  { id: "confirm", label: "Confirm" },
  { id: "results", label: "Results" },
];

interface State {
  step: ConfluenceStep;
  document: string;
  splitMode: SplitMode;
  prompt: string;
  openaiKey: string;
  splitting: boolean;
  splitError: string | null;

  pages: DocPage[];

  spaces: ConfluenceSpace[];
  spacesLoaded: boolean;
  selectedSpaceId: string | null;
  parentPageId: string;

  pushResults: ConfluencePushItem[];
  pushing: boolean;
  pushStartedAt: number | null;
  pushFinishedAt: number | null;

  setStep: (s: ConfluenceStep) => void;
  setDocument: (s: string) => void;
  setSplitMode: (m: SplitMode) => void;
  setPrompt: (p: string) => void;
  setOpenaiKey: (k: string) => void;
  setSplitting: (v: boolean) => void;
  setSplitError: (e: string | null) => void;
  setPages: (p: DocPage[]) => void;
  updatePage: (id: string, patch: Partial<Omit<DocPage, "id">>) => void;
  removePage: (id: string) => void;
  addPage: () => void;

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
}

let counter = 0;
function newId() {
  counter++;
  return `page-${Date.now().toString(36)}-${counter}`;
}

export const useConfluenceStore = create<State>((set) => ({
  step: "import",
  document: "",
  splitMode: "headings-h1",
  prompt: "",
  openaiKey: "",
  splitting: false,
  splitError: null,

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
  setDocument: (s) => set({ document: s }),
  setSplitMode: (m) => set({ splitMode: m }),
  setPrompt: (p) => set({ prompt: p }),
  setOpenaiKey: (k) => set({ openaiKey: k }),
  setSplitting: (v) => set({ splitting: v }),
  setSplitError: (e) => set({ splitError: e }),
  setPages: (p) => set({ pages: p }),
  updatePage: (id, patch) =>
    set((state) => ({
      pages: state.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
  removePage: (id) =>
    set((state) => ({ pages: state.pages.filter((p) => p.id !== id) })),
  addPage: () =>
    set((state) => ({
      pages: [...state.pages, { id: newId(), title: "Untitled", body: "" }],
    })),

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

  reset: () =>
    set({
      step: "import",
      document: "",
      prompt: "",
      pages: [],
      spaces: [],
      spacesLoaded: false,
      selectedSpaceId: null,
      parentPageId: "",
      pushResults: [],
      pushing: false,
      pushStartedAt: null,
      pushFinishedAt: null,
      splitting: false,
      splitError: null,
    }),
}));

export { newId as newPageId };

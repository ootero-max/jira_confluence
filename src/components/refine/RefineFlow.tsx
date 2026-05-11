"use client";

import { useRefineStore } from "@/store/useRefineStore";
import { RefineStepper } from "./RefineStepper";
import { ImportIdeasStep } from "./ImportIdeasStep";
import { RefineStoriesStep } from "./RefineStoriesStep";
import { ReviewRefinedStep } from "./ReviewRefinedStep";
import { ConnectRefineStep } from "./ConnectRefineStep";
import { ConfirmRefineStep } from "./ConfirmRefineStep";
import { ResultsRefineView } from "./ResultsRefineView";

export function RefineFlow() {
  const step = useRefineStore((s) => s.step);
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <RefineStepper current={step} />
      </div>
      {step === "import" && <ImportIdeasStep />}
      {step === "refine" && <RefineStoriesStep />}
      {step === "review" && <ReviewRefinedStep />}
      {step === "connect" && <ConnectRefineStep />}
      {step === "confirm" && <ConfirmRefineStep />}
      {step === "results" && <ResultsRefineView />}
    </div>
  );
}

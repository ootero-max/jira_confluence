"use client";

import { useConfluenceStore } from "@/store/useConfluenceStore";
import { ConfluenceStepper } from "./ConfluenceStepper";
import { ImportDocStep } from "./ImportDocStep";
import { SplitStep } from "./SplitStep";
import { ReviewPagesStep } from "./ReviewPagesStep";
import { ConnectConfluenceStep } from "./ConnectConfluenceStep";
import { ConfirmConfluenceStep } from "./ConfirmConfluenceStep";
import { ResultsConfluenceView } from "./ResultsConfluenceView";

export function ConfluenceFlow() {
  const step = useConfluenceStore((s) => s.step);

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <ConfluenceStepper current={step} />
      </div>
      {step === "import" && <ImportDocStep />}
      {step === "split" && <SplitStep />}
      {step === "review" && <ReviewPagesStep />}
      {step === "connect" && <ConnectConfluenceStep />}
      {step === "confirm" && <ConfirmConfluenceStep />}
      {step === "results" && <ResultsConfluenceView />}
    </div>
  );
}

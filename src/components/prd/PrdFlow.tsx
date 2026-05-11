"use client";

import { usePrdStore } from "@/store/usePrdStore";
import { PrdStepper } from "./PrdStepper";
import { ImportEpicsStep } from "./ImportEpicsStep";
import { GeneratePrdStep } from "./GeneratePrdStep";
import { ReviewPrdStep } from "./ReviewPrdStep";
import { ConnectPrdStep } from "./ConnectPrdStep";
import { ConfirmPrdStep } from "./ConfirmPrdStep";
import { ResultsPrdView } from "./ResultsPrdView";

export function PrdFlow() {
  const step = usePrdStore((s) => s.step);

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <PrdStepper current={step} />
      </div>
      {step === "import" && <ImportEpicsStep />}
      {step === "generate" && <GeneratePrdStep />}
      {step === "review" && <ReviewPrdStep />}
      {step === "connect" && <ConnectPrdStep />}
      {step === "confirm" && <ConfirmPrdStep />}
      {step === "results" && <ResultsPrdView />}
    </div>
  );
}

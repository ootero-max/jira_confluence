"use client";

import { useAppStore } from "@/store/useAppStore";
import { Stepper } from "@/components/Stepper";
import { ImportStep } from "@/components/ImportStep";
import { ReviewStep } from "@/components/ReviewStep";
import { ConnectStep } from "@/components/ConnectStep";
import { ConfirmStep } from "@/components/ConfirmStep";
import { ResultsView } from "@/components/ResultsView";

export function JiraFlow() {
  const step = useAppStore((s) => s.step);

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <Stepper current={step} />
      </div>
      {step === "import" && <ImportStep />}
      {step === "review" && <ReviewStep />}
      {step === "connect" && <ConnectStep />}
      {step === "confirm" && <ConfirmStep />}
      {step === "results" && <ResultsView />}
    </div>
  );
}

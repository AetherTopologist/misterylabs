import { useEffect, useRef, useState } from "react";
import { isStale, runExperiment, type ExperimentRequest, type ExperimentResult, type Progress } from "../presentation";

/** One request, one solve. Cancels the previous request and any request still open on unmount. */
export function useLiveRun() {
  const [result, setResult] = useState<ExperimentResult | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  const start = (req: ExperimentRequest) => {
    cancelRef.current?.();
    setBusy(true);
    setProgress(null);
    setResult(null);
    const handle = runExperiment(req, { onProgress: setProgress });
    cancelRef.current = handle.cancel;
    void handle.result.then(
      (next) => {
        setResult(next);
        setBusy(false);
      },
      () => setBusy(false),
    );
  };

  const cancel = () => cancelRef.current?.();

  useEffect(() => () => cancelRef.current?.(), []);

  return { result, progress, busy, start, cancel };
}

export { isStale };

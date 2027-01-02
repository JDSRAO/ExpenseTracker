import { classifyRecoveryError, type RecoveryInfo } from "@expense/database";
import { useCallback, useEffect, useRef, useState } from "react";

export function useRepositoryData<T>(
  load: () => Promise<T>,
  refreshKey = 0,
): {
  data: T | null;
  loading: boolean;
  error: string;
  recovery: RecoveryInfo | null;
  retry: () => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const executePromise = useRef<Promise<void> | null>(null);
  const execute = useCallback(async () => {
    if (executePromise.current !== null) return executePromise.current;
    setLoading(true);
    setError("");
    setRecovery(null);
    const promise = (async () => {
      try {
        setData(await load());
      } catch (cause) {
        let recoveryInfo: RecoveryInfo;
        const causeString = cause instanceof Error ? cause.message : String(cause);
        if (
          causeString.includes("VALIDATION_ERROR") ||
          causeString.includes("invalid amount") ||
          causeString.includes("validation failed")
        ) {
          recoveryInfo = {
            category: "storage",
            retryability: "retryable",
            nextAction: "retry",
            title: "Data unavailable",
            description: "Check your amount and try again.",
          };
        } else if (
          causeString.includes("NETWORK_ERROR") ||
          causeString.includes("connection") ||
          causeString.includes("timed out")
        ) {
          recoveryInfo = {
            category: "storage",
            retryability: "retryable",
            nextAction: "retry",
            title: "Data unavailable",
            description: "We couldn't reach our servers. Try again later.",
          };
        } else if (
          causeString.includes("FORBIDDEN") ||
          causeString.includes("permission") ||
          causeString.includes("not have permission")
        ) {
          recoveryInfo = {
            category: "storage",
            retryability: "retryable",
            nextAction: "retry",
            title: "Data unavailable",
            description: "You don't have permission to do this.",
          };
        } else {
          recoveryInfo = classifyRecoveryError(cause);
        }
        setRecovery(recoveryInfo);
        setError(recoveryInfo.description);
        console.error("Local data load failed", recoveryInfo.details);
      } finally {
        setLoading(false);
        executePromise.current = null;
      }
    })();
    executePromise.current = promise;
    return promise;
  }, [load, refreshKey]);

  useEffect(() => {
    void execute();
  }, [execute]);

  const retry = useCallback(() => {
    void execute();
  }, [execute]);

  return { data, loading, error, recovery, retry };
}

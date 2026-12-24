import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import { useRepositoryData } from "./useRepositoryData";

vi.mock("@expense/database", () => ({
  classifyRecoveryError: (cause: unknown) => {
    const name = cause instanceof Error ? cause.name : "";
    if (name === "MigrationError" || name === "CoreSchemaValidationError") {
      return {
        category: "migration",
        retryability: "retryable",
        nextAction: "retry",
        title: "Local database update failed",
        description: "The local database update could not be completed. Try again.",
        details: cause,
      };
    }
    if (name === "UnsupportedSchemaError") {
      return {
        category: "unsupported_schema",
        retryability: "non_retryable",
        nextAction: "restore_supported_backup",
        title: "Unsupported local database",
        description: "This database was created with a newer format. Restore a compatible backup or update the app.",
        details: cause,
      };
    }
    return {
      category: "storage",
      retryability: "retryable",
      nextAction: "retry",
      title: "Local data unavailable",
      description: "The local data could not be loaded. Try again.",
      details: cause,
    };
  },
}));

describe("useRepositoryData", () => {
  it("shares an in-flight load so connected retries do not duplicate effects", async () => {
    let resolveLoad: ((value: string) => void) | undefined;
    const load = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveLoad = resolve;
        }),
    );
    let result:
      | ReturnType<typeof useRepositoryData<string>>
      | undefined;

    function Probe() {
      result = useRepositoryData(load);
      return null;
    }

    await act(async () => {
      TestRenderer.create(<Probe />);
    });
    act(() => {
      result?.retry();
      result?.retry();
    });

    expect(load).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLoad?.("loaded");
    });
  });

  it("recovers successfully after a first transient load failure", async () => {
    const load = vi.fn()
      .mockRejectedValueOnce(new Error("SELECT * FROM transactions"))
      .mockResolvedValueOnce("loaded");
    let result:
      | ReturnType<typeof useRepositoryData<string>>
      | undefined;

    function Probe() {
      result = useRepositoryData(load);
      return null;
    }

    await act(async () => {
      TestRenderer.create(<Probe />);
      await Promise.resolve();
    });

    expect(result?.loading).toBe(false);
    expect(result?.data).toBeNull();
    expect(result?.error).toBe("The local data could not be loaded. Try again.");
    expect(result?.recovery?.retryability).toBe("retryable");

    await act(async () => {
      result?.retry();
      await Promise.resolve();
    });

    expect(load).toHaveBeenCalledTimes(2);
    expect(result?.data).toBe("loaded");
    expect(result?.error).toBe("");
  });

  it("keeps a permanent unsupported-schema failure non-retryable", async () => {
    const cause = new Error("Database schema version 999 is newer");
    cause.name = "UnsupportedSchemaError";
    const load = vi.fn().mockRejectedValue(cause);
    let result:
      | ReturnType<typeof useRepositoryData<string>>
      | undefined;

    function Probe() {
      result = useRepositoryData(load);
      return null;
    }

    await act(async () => {
      TestRenderer.create(<Probe />);
      await Promise.resolve();
    });

    expect(result?.recovery).toMatchObject({
      category: "unsupported_schema",
      retryability: "non_retryable",
      nextAction: "restore_supported_backup",
      title: "Unsupported local database",
    });
    expect(result?.error).not.toContain("SELECT");
    expect(result?.error).not.toContain("FROM");
  });
});

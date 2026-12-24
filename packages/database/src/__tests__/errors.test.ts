import { describe, expect, it } from "vitest";
import {
  classifyRecoveryError,
  MigrationError,
  StorageError,
  UnsupportedSchemaError,
} from "../errors.js";

describe("recovery error classification", () => {
  it("classifies migration failures as retryable", () => {
    expect(classifyRecoveryError(new MigrationError("raw migration detail"))).toMatchObject({
      category: "migration",
      retryability: "retryable",
      nextAction: "retry",
    });
  });

  it("classifies storage failures as retryable", () => {
    expect(classifyRecoveryError(new StorageError("raw storage detail"))).toMatchObject({
      category: "storage",
      retryability: "retryable",
      nextAction: "retry",
    });
  });

  it("classifies unsupported schemas as non-retryable", () => {
    expect(classifyRecoveryError(new UnsupportedSchemaError(14, 13))).toMatchObject({
      category: "unsupported_schema",
      retryability: "non_retryable",
      nextAction: "restore_supported_backup",
    });
  });

  it("does not expose raw SQL or table names in primary copy", () => {
    const recovery = classifyRecoveryError(
      new MigrationError("missing table journal_postings while ALTER TABLE journal_postings"),
    );
    expect(recovery.description).not.toContain("journal_postings");
    expect(recovery.description).not.toContain("ALTER TABLE");
  });
});

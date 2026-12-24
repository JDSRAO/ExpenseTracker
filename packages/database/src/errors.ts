export class DatabaseError extends Error {
  public override readonly name: string = "DatabaseError";

  public constructor(
    message: string,
    public readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export class MigrationError extends DatabaseError {
  public override readonly name: string = "MigrationError";

  public constructor(message: string, options?: ErrorOptions) {
    super(message, "MIGRATION_FAILED", options);
  }
}

export class UnsupportedSchemaError extends MigrationError {
  public override readonly name = "UnsupportedSchemaError";

  public constructor(version: number, supportedVersion: number) {
    super(`Database schema version ${version} is newer than supported version ${supportedVersion}`);
  }
}

export class CoreSchemaValidationError extends MigrationError {
  public override readonly name = "CoreSchemaValidationError";

  public constructor(message: string) {
    super(`Required core schema is missing or invalid: ${message}`);
  }
}

export class NotFoundError extends DatabaseError {
  public override readonly name = "NotFoundError";

  public constructor(entity: string, id: string) {
    super(`${entity} ${id} was not found`, "NOT_FOUND");
  }
}

export class ConflictError extends DatabaseError {
  public override readonly name = "ConflictError";

  public constructor(message: string) {
    super(message, "CONFLICT");
  }
}

export class IdempotencyConflictError extends DatabaseError {
  public override readonly name = "IdempotencyConflictError";

  public constructor(message = "The idempotency key was already used for different data") {
    super(message, "IDEMPOTENCY_CONFLICT");
  }
}

export class BackupValidationError extends DatabaseError {
  public override readonly name = "BackupValidationError";

  public constructor(message: string) {
    super(message, "INVALID_BACKUP");
  }
}

export class StorageError extends DatabaseError {
  public override readonly name = "StorageError";

  public constructor(message: string, options?: ErrorOptions) {
    super(message, "STORAGE_FAILED", options);
  }
}

export type RecoveryCategory = "migration" | "storage" | "unsupported_schema";
export type RecoveryRetryability = "retryable" | "non_retryable";
export type RecoveryNextAction = "retry" | "restore_supported_backup";

export type RecoveryInfo = {
  readonly category: RecoveryCategory;
  readonly retryability: RecoveryRetryability;
  readonly nextAction: RecoveryNextAction;
  readonly title: string;
  readonly description: string;
  readonly details?: unknown;
};

export function classifyRecoveryError(cause: unknown): RecoveryInfo {
  if (cause instanceof UnsupportedSchemaError) {
    return {
      category: "unsupported_schema",
      retryability: "non_retryable",
      nextAction: "restore_supported_backup",
      title: "Unsupported local database",
      description:
        "This database was created with a newer format. Restore a compatible backup or update the app.",
      details: cause,
    };
  }

  if (cause instanceof MigrationError) {
    return {
      category: "migration",
      retryability: "retryable",
      nextAction: "retry",
      title: "Local database update failed",
      description: "The local database update could not be completed. Try again.",
      details: cause,
    };
  }

  if (cause instanceof StorageError) {
    return {
      category: "storage",
      retryability: "retryable",
      nextAction: "retry",
      title: "Local storage unavailable",
      description: "The local database could not be accessed. Try again.",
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
}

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
  public override readonly name = "MigrationError";

  public constructor(message: string, options?: ErrorOptions) {
    super(message, "MIGRATION_FAILED", options);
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

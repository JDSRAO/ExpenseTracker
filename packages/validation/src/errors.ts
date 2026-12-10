export class ValidationError extends Error {
  public override readonly name = "ValidationError";

  public constructor(message: string, public readonly code = "INVALID_VALUE") {
    super(message);
  }
}

export function fail(message: string): never {
  throw new ValidationError(message);
}

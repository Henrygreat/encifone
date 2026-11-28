export class ValidationError extends Error {
  constructor(readonly issues: string[]) {
    super("Invalid request body.");
    this.name = "ValidationError";
  }
}

/** Records inaccessible to the active tenant use the same error as missing records. */
export class NotFoundError extends Error {
  constructor(message = "The requested record was not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

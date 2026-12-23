export function validLocalFinancialDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function recurrenceValidation(draft: {
  readonly startsOn: string;
  readonly endsOn: string;
  readonly interval: string;
  readonly monthDay: string;
  readonly occurrenceLimit: string;
}): string {
  if (!validLocalFinancialDate(draft.startsOn)) {
    return "Enter a valid start date as YYYY-MM-DD.";
  }
  if (draft.endsOn && !validLocalFinancialDate(draft.endsOn)) {
    return "Enter an optional end date as YYYY-MM-DD.";
  }
  if (draft.endsOn && draft.endsOn < draft.startsOn) {
    return "The end date may not precede the start date.";
  }
  const interval = Number(draft.interval);
  if (!Number.isInteger(interval) || interval < 1) {
    return "Enter a positive whole-number interval.";
  }
  if (draft.monthDay && (
    !/^\d+$/.test(draft.monthDay) ||
    Number(draft.monthDay) < 1 ||
    Number(draft.monthDay) > 31
  )) {
    return "Enter a month day from 1 through 31.";
  }
  if (draft.occurrenceLimit &&
    (!/^\d+$/.test(draft.occurrenceLimit) || Number(draft.occurrenceLimit) < 1)
  ) {
    return "Occurrence limit must be a positive whole number.";
  }
  return "";
}

export function endConfirmationCopy(): {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
} {
  return {
    title: "End recurring rule?",
    message: "Future occurrences will stop. Generated transactions and journals remain unchanged.",
    confirmLabel: "End rule",
  };
}

export function recurringGenerationFailureMessage(cause: unknown): string {
  return cause instanceof Error
    ? cause.message
    : "Generation failed. No local rule or history was changed; retry.";
}

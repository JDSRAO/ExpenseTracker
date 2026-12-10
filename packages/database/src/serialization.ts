import type { DurableRecord } from "@expense/domain";
import type { SqliteRow } from "./types.js";
import { DatabaseError } from "./errors.js";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

function normalize(value: unknown): JsonValue {
  if (value === null || typeof value === "boolean" || typeof value === "number" || typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === "object") {
    const result: Record<string, JsonValue> = {};
    for (const key of Object.keys(value).sort()) {
      const member = (value as Record<string, unknown>)[key];
      if (member !== undefined) result[key] = normalize(member);
    }
    return result;
  }
  throw new DatabaseError("Cannot serialize a non-JSON database value", "SERIALIZATION_FAILED");
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value));
}

export function serializeRecord(record: DurableRecord): string {
  return canonicalJson(record);
}

export function parseRecord<T>(row: SqliteRow | null, table: string): T | null {
  if (row === null) return null;
  const payload = row["payload"];
  if (typeof payload !== "string") {
    throw new DatabaseError(`Stored ${table} payload is invalid`, "CORRUPT_RECORD");
  }
  return JSON.parse(payload) as T;
}

export function snapshotChecksum(value: unknown): string {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  let hash = 0xcbf29ce484222325n;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

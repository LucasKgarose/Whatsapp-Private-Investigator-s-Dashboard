import type { NotificationLogEntry, DecryptedDbEntry } from "@/types";
import { MessageStatus } from "@/types";
import type { DataLoaderService } from "./interfaces";

/**
 * Structured error for data loading failures.
 * Thrown on malformed JSON or schema validation failures.
 */
export class LoadError extends Error {
  constructor(
    message: string,
    public readonly details?: string[]
  ) {
    super(message);
    this.name = "LoadError";
  }
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () =>
      reject(new LoadError(`Failed to read file: ${file.name}`));
    reader.readAsText(file);
  });
}

function validateNotificationEntry(
  entry: unknown,
  index: number
): string[] {
  const errors: string[] = [];
  if (typeof entry !== "object" || entry === null) {
    return [`entries[${index}]: expected an object`];
  }
  const obj = entry as Record<string, unknown>;

  if (typeof obj.id !== "string") errors.push(`entries[${index}].id: expected string`);
  if (typeof obj.sender !== "string") errors.push(`entries[${index}].sender: expected string`);
  if (typeof obj.content !== "string") errors.push(`entries[${index}].content: expected string`);
  if (typeof obj.timestamp !== "number") errors.push(`entries[${index}].timestamp: expected number`);
  if (typeof obj.appPackage !== "string") errors.push(`entries[${index}].appPackage: expected string`);

  return errors;
}

const VALID_STATUSES = new Set<string>([
  MessageStatus.READ,
  MessageStatus.DELIVERED,
  MessageStatus.DELETED,
]);

function validateDecryptedDbEntry(
  entry: unknown,
  index: number
): string[] {
  const errors: string[] = [];
  if (typeof entry !== "object" || entry === null) {
    return [`entries[${index}]: expected an object`];
  }
  const obj = entry as Record<string, unknown>;

  if (typeof obj.id !== "string") errors.push(`entries[${index}].id: expected string`);
  if (typeof obj.sender !== "string") errors.push(`entries[${index}].sender: expected string`);
  if (typeof obj.content !== "string") errors.push(`entries[${index}].content: expected string`);
  if (typeof obj.timestamp !== "number") errors.push(`entries[${index}].timestamp: expected number`);
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status)) {
    errors.push(`entries[${index}].status: expected one of READ, DELIVERED, DELETED`);
  }
  if (typeof obj.isDeleted !== "boolean") errors.push(`entries[${index}].isDeleted: expected boolean`);
  if (obj.readTimestamp !== null && typeof obj.readTimestamp !== "number") {
    errors.push(`entries[${index}].readTimestamp: expected number or null`);
  }
  if (obj.deliveredTimestamp !== null && typeof obj.deliveredTimestamp !== "number") {
    errors.push(`entries[${index}].deliveredTimestamp: expected number or null`);
  }

  return errors;
}

function validateEnvelope(data: unknown): string[] {
  const errors: string[] = [];
  if (typeof data !== "object" || data === null) {
    return ["Expected a JSON object at root level"];
  }
  const obj = data as Record<string, unknown>;

  if (typeof obj.deviceIMEI !== "string") errors.push("deviceIMEI: expected string");
  if (typeof obj.exportDate !== "number") errors.push("exportDate: expected number");
  if (!Array.isArray(obj.entries)) errors.push("entries: expected an array");

  return errors;
}

/**
 * Parse and validate a Notification Log JSON string.
 * Exported for direct testing without File objects.
 */
export function parseNotificationLogJSON(json: string): NotificationLogEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new LoadError("Malformed JSON: unable to parse input");
  }

  const envelopeErrors = validateEnvelope(data);
  if (envelopeErrors.length > 0) {
    throw new LoadError("Schema validation failed", envelopeErrors);
  }

  const obj = data as { entries: unknown[] };
  const allErrors: string[] = [];

  for (let i = 0; i < obj.entries.length; i++) {
    const entryErrors = validateNotificationEntry(obj.entries[i], i);
    allErrors.push(...entryErrors);
  }

  if (allErrors.length > 0) {
    throw new LoadError("Schema validation failed for notification log entries", allErrors);
  }

  return obj.entries as NotificationLogEntry[];
}

/**
 * Parse and validate a Decrypted Database JSON string.
 * Exported for direct testing without File objects.
 */
export function parseDecryptedDatabaseJSON(json: string): DecryptedDbEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new LoadError("Malformed JSON: unable to parse input");
  }

  const envelopeErrors = validateEnvelope(data);
  if (envelopeErrors.length > 0) {
    throw new LoadError("Schema validation failed", envelopeErrors);
  }

  const obj = data as { entries: unknown[] };
  const allErrors: string[] = [];

  for (let i = 0; i < obj.entries.length; i++) {
    const entryErrors = validateDecryptedDbEntry(obj.entries[i], i);
    allErrors.push(...entryErrors);
  }

  if (allErrors.length > 0) {
    throw new LoadError("Schema validation failed for decrypted database entries", allErrors);
  }

  return obj.entries as DecryptedDbEntry[];
}

class DataLoaderServiceImpl implements DataLoaderService {
  async loadNotificationLog(file: File): Promise<NotificationLogEntry[]> {
    const text = await readFileAsText(file);
    return parseNotificationLogJSON(text);
  }

  async loadDecryptedDatabase(file: File): Promise<DecryptedDbEntry[]> {
    const text = await readFileAsText(file);
    return parseDecryptedDatabaseJSON(text);
  }
}

export const dataLoaderService = new DataLoaderServiceImpl();
export { DataLoaderServiceImpl };

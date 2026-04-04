import { describe, it, expect } from "vitest";
import {
  LoadError,
  parseNotificationLogJSON,
  parseDecryptedDatabaseJSON,
  DataLoaderServiceImpl,
} from "./DataLoaderService";

function makeNotificationLogJSON(
  entries: unknown[] = [],
  overrides: Record<string, unknown> = {}
): string {
  return JSON.stringify({
    deviceIMEI: "123456789012345",
    exportDate: 1700000000000,
    entries,
    ...overrides,
  });
}

function makeDecryptedDbJSON(
  entries: unknown[] = [],
  overrides: Record<string, unknown> = {}
): string {
  return JSON.stringify({
    deviceIMEI: "123456789012345",
    exportDate: 1700000000000,
    entries,
    ...overrides,
  });
}

const validNotificationEntry = {
  id: "n1",
  sender: "Alice",
  content: "Hello",
  timestamp: 1700000000000,
  appPackage: "com.whatsapp",
};

const validDbEntry = {
  id: "d1",
  sender: "Alice",
  content: "Hello",
  timestamp: 1700000000000,
  status: "READ",
  isDeleted: false,
  readTimestamp: 1700000001000,
  deliveredTimestamp: 1700000000500,
};

describe("parseNotificationLogJSON", () => {
  it("parses valid notification log with entries", () => {
    const json = makeNotificationLogJSON([validNotificationEntry]);
    const result = parseNotificationLogJSON(json);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(validNotificationEntry);
  });

  it("parses empty entries array", () => {
    const json = makeNotificationLogJSON([]);
    const result = parseNotificationLogJSON(json);
    expect(result).toHaveLength(0);
  });

  it("throws LoadError on malformed JSON", () => {
    expect(() => parseNotificationLogJSON("{not valid json")).toThrow(LoadError);
    expect(() => parseNotificationLogJSON("{not valid json")).toThrow(
      "Malformed JSON"
    );
  });

  it("throws LoadError when deviceIMEI is not a string", () => {
    const json = JSON.stringify({
      deviceIMEI: 12345,
      exportDate: 1700000000000,
      entries: [],
    });
    expect(() => parseNotificationLogJSON(json)).toThrow(LoadError);
  });

  it("throws LoadError when entries is not an array", () => {
    const json = JSON.stringify({
      deviceIMEI: "123",
      exportDate: 1700000000000,
      entries: "not-an-array",
    });
    expect(() => parseNotificationLogJSON(json)).toThrow(LoadError);
  });

  it("throws LoadError when entry has missing fields", () => {
    const json = makeNotificationLogJSON([{ id: "n1" }]);
    try {
      parseNotificationLogJSON(json);
      expect.fail("Should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(LoadError);
      const err = e as LoadError;
      expect(err.details).toBeDefined();
      expect(err.details!.length).toBeGreaterThan(0);
    }
  });

  it("throws LoadError when entry has wrong types", () => {
    const json = makeNotificationLogJSON([
      { ...validNotificationEntry, timestamp: "not-a-number" },
    ]);
    expect(() => parseNotificationLogJSON(json)).toThrow(LoadError);
  });
});

describe("parseDecryptedDatabaseJSON", () => {
  it("parses valid decrypted database with entries", () => {
    const json = makeDecryptedDbJSON([validDbEntry]);
    const result = parseDecryptedDatabaseJSON(json);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(validDbEntry);
  });

  it("accepts null readTimestamp and deliveredTimestamp", () => {
    const entry = {
      ...validDbEntry,
      readTimestamp: null,
      deliveredTimestamp: null,
    };
    const json = makeDecryptedDbJSON([entry]);
    const result = parseDecryptedDatabaseJSON(json);
    expect(result[0]!.readTimestamp).toBeNull();
    expect(result[0]!.deliveredTimestamp).toBeNull();
  });

  it("accepts all valid status values", () => {
    for (const status of ["READ", "DELIVERED", "DELETED"]) {
      const json = makeDecryptedDbJSON([{ ...validDbEntry, status }]);
      const result = parseDecryptedDatabaseJSON(json);
      expect(result[0]!.status).toBe(status);
    }
  });

  it("throws LoadError on invalid status", () => {
    const json = makeDecryptedDbJSON([
      { ...validDbEntry, status: "UNKNOWN" },
    ]);
    expect(() => parseDecryptedDatabaseJSON(json)).toThrow(LoadError);
  });

  it("throws LoadError on malformed JSON", () => {
    expect(() => parseDecryptedDatabaseJSON("{{bad")).toThrow(LoadError);
  });

  it("throws LoadError when isDeleted is not boolean", () => {
    const json = makeDecryptedDbJSON([
      { ...validDbEntry, isDeleted: "yes" },
    ]);
    expect(() => parseDecryptedDatabaseJSON(json)).toThrow(LoadError);
  });

  it("throws LoadError on missing envelope fields", () => {
    const json = JSON.stringify({ entries: [] });
    expect(() => parseDecryptedDatabaseJSON(json)).toThrow(LoadError);
  });
});

describe("DataLoaderServiceImpl", () => {
  const service = new DataLoaderServiceImpl();

  it("loadNotificationLog reads file and parses", async () => {
    const json = makeNotificationLogJSON([validNotificationEntry]);
    const file = new File([json], "notifications.json", {
      type: "application/json",
    });
    const result = await service.loadNotificationLog(file);
    expect(result).toHaveLength(1);
    expect(result[0]!.sender).toBe("Alice");
  });

  it("loadDecryptedDatabase reads file and parses", async () => {
    const json = makeDecryptedDbJSON([validDbEntry]);
    const file = new File([json], "database.json", {
      type: "application/json",
    });
    const result = await service.loadDecryptedDatabase(file);
    expect(result).toHaveLength(1);
    expect(result[0]!.status).toBe("READ");
  });

  it("loadNotificationLog throws LoadError on invalid file content", async () => {
    const file = new File(["not json"], "bad.json", {
      type: "application/json",
    });
    await expect(service.loadNotificationLog(file)).rejects.toThrow(LoadError);
  });

  it("loadDecryptedDatabase throws LoadError on invalid file content", async () => {
    const file = new File(["not json"], "bad.json", {
      type: "application/json",
    });
    await expect(service.loadDecryptedDatabase(file)).rejects.toThrow(
      LoadError
    );
  });
});

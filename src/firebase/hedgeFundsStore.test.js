import { beforeEach, describe, expect, it, vi } from "vitest";

const fs = vi.hoisted(() => ({
  getDocsFromServer: vi.fn(),
  set: vi.fn(),
  commit: vi.fn().mockResolvedValue(),
}));
vi.mock("./firestoreService", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  deleteDoc: vi.fn(),
  doc: (db, col, id) => id,
  getDocs: vi.fn(),
  getDocsFromServer: fs.getDocsFromServer,
  setDoc: vi.fn(),
  writeBatch: () => ({ set: fs.set, commit: fs.commit }),
}));

import { seedMissingHedgeFunds } from "./hedgeFundsStore";

describe("seedMissingHedgeFunds", () => {
  beforeEach(() => vi.clearAllMocks());
  const directory = [{ id: "a" }, { id: "b" }];

  it("leaves the funds already saved as they are", async () => {
    fs.getDocsFromServer.mockResolvedValue({ docs: [{ id: "a" }] });
    const added = await seedMissingHedgeFunds(directory);
    expect(added.map((f) => f.id)).toEqual(["b"]);
    expect(fs.set.mock.calls.map(([id]) => id)).toEqual(["b"]);
  });

  it("writes nothing when the saved funds can't be read", async () => {
    fs.getDocsFromServer.mockRejectedValue(new Error("offline"));
    await expect(seedMissingHedgeFunds(directory)).rejects.toThrow("offline");
    expect(fs.commit).not.toHaveBeenCalled();
  });
});

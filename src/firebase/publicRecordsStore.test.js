// Deleting a public record is remembered, so a refresh doesn't add it back.
import { expect, it, vi } from "vitest";

const saved = vi.hoisted(() => ({}));

// Just enough of Firestore, kept in `saved` as { "collection/id": fields }.
vi.mock("firebase/firestore", () => ({
  collection: (_db, name) => name,
  doc: (col, id) => `${col}/${id}`,
  where: (_field, _op, value) => value,
  query: (col, state) => ({ col, state }),
  getDocs: async ({ col, state }) => ({
    docs: Object.entries(saved)
      .filter(([k, d]) => k.startsWith(`${col}/`) && d.state === state)
      .map(([k, d]) => ({ id: k.split("/")[1], data: () => d })),
  }),
  writeBatch: () => {
    const writes = [];
    return {
      set: (key, d) => writes.push(() => (saved[key] = d)),
      delete: (key) => writes.push(() => delete saved[key]),
      commit: async () => writes.forEach((w) => w()),
    };
  },
}));
vi.mock("./firestoreService", () => ({ db: {} }));

import {
  addNewPublicRecords,
  deletePublicRecords,
  fetchPublicRecordsByState,
} from "./publicRecordsStore";

it("a refresh skips records that were deleted", async () => {
  const oak = { id: "MI_1", state: "MI", street: "1 Oak St", parcelId: "77" };
  const elm = { id: "MI_2", state: "MI", street: "2 Elm St", parcelId: "" };
  await addNewPublicRecords("MI", [oak, elm], []);
  await deletePublicRecords([oak]);
  const left = await fetchPublicRecordsByState("MI");
  expect(left.map((r) => r.id)).toEqual(["MI_2"]);

  const ash = { id: "MI_3", street: "3 Ash St", parcelId: "" };
  const pulled = [oak, { ...oak, id: "MI_9", city: "Detroit" }, elm, ash];
  const added = await addNewPublicRecords("MI", pulled, left);
  expect(added.map((r) => r.id)).toEqual(["MI_3"]);
  expect(saved["publicRecords/MI_1"]).toBeUndefined();
});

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

import { buildPublicRecordId } from "../utils/publicRecordsShared";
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

it("records saved under a short city show the real one and aren't added twice", async () => {
  const sourceName = "City of Cincinnati Code Enforcement Violations";
  const old = (id, street, phones) => ({
    id,
    street,
    sourceName,
    city: "CINC",
    address: `${street}, CINC, OH`,
    skipTrace: { phones, lookupFinished: true },
  });
  await addNewPublicRecords(
    "OH",
    [old("OH_1", "2323 ROHS ST", []), old("OH_2", "9 ELM ST", ["x"])],
    [],
  );
  const shown = await fetchPublicRecordsByState("OH");
  expect(shown[0]).toMatchObject({
    city: "Cincinnati",
    address: "2323 ROHS ST, Cincinnati, OH",
    skipTrace: null,
  });
  expect(shown[1].skipTrace.phones).toEqual(["x"]);

  await deletePublicRecords([shown[1]]);
  const pulled = ["2323 ROHS ST", "9 ELM ST", "5 ASH ST"].map((street) => ({
    id: buildPublicRecordId({ state: "OH", street, city: "Cincinnati" }),
    state: "OH",
    street,
    city: "Cincinnati",
  }));
  const left = await fetchPublicRecordsByState("OH");
  const added = await addNewPublicRecords("OH", pulled, left);
  expect(added.map((r) => r.street)).toEqual(["5 ASH ST"]);
});

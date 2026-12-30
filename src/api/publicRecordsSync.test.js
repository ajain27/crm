// @vitest-environment node
// What a Public Records pull saves, and when the weekly one is due.
import { expect, it } from "vitest";
import {
  persistStateRecordsAdmin,
  statesDueForSync,
} from "../../api/_lib/publicRecords/weeklySync.js";
import { newPublicRecords } from "../utils/publicRecordsShared";

// Just enough of Firestore: `data` is { collection: { id: fields } }.
function fakeDb(data) {
  const docs = (name) =>
    Object.entries(data[name] || {}).map(([id, d]) => ({ id, data: () => d }));
  const ref = (name, id) => ({
    write: (d) => (data[name] = { ...data[name], [id]: d }),
    async set(d) {
      this.write(d);
    },
  });
  return {
    collection: (name) => ({
      get: async () => ({ docs: docs(name) }),
      where: () => ({ get: async () => ({ docs: docs(name) }) }),
      doc: (id) => ref(name, id),
    }),
    batch: () => {
      const writes = [];
      return {
        set: (r, d) => writes.push(() => r.write(d)),
        commit: async () => writes.forEach((w) => w()),
      };
    },
  };
}

const oak = { id: "MI_1", street: "1 Oak St", parcelId: "77", city: "Detroit" };

it("skips records already saved, by id or by street and parcel number", () => {
  const incoming = [
    { ...oak, status: "Closed" },
    { ...oak, id: "MI_2", street: "1 Oak Street", city: "" },
    { id: "MI_3", street: "1 Oak St", parcelId: "88" },
    { id: "MI_3", street: "1 Oak St", parcelId: "88" },
    { id: "MI_4", street: "2 Elm St", parcelId: "" },
  ];
  expect(newPublicRecords([oak], incoming).map((r) => r.id)).toEqual([
    "MI_3",
    "MI_4",
  ]);
});

it("the weekly job adds new records and doesn't touch saved ones", async () => {
  const saved = { ...oak, notes: "Call Monday", callCount: 2, status: "Open" };
  const data = { publicRecords: { MI_1: saved } };
  const result = await persistStateRecordsAdmin(fakeDb(data), {
    state: "MI",
    pulledAt: "2026-12-29T14:00:00.000Z",
    pullWeek: "2026-W53",
    records: [
      { ...oak, status: "Closed", categories: ["vacant"] },
      { id: "MI_5", street: "5 Ash St", categories: ["probate"] },
    ],
    sources: [],
  });
  expect(result.newCount).toBe(1);
  expect(data.publicRecords.MI_1).toBe(saved);
  expect(data.publicRecords.MI_5.firstSeenAt).toBe("2026-12-29T14:00:00.000Z");
  expect(data.publicRecordsMeta.MI).toMatchObject({
    fetchedCount: 2,
    newThisPull: 1,
  });
});

it("the weekly job doesn't add back deleted records", async () => {
  const data = {
    publicRecordsDeleted: {
      MI_1: { state: "MI", street: "1 Oak St", parcelId: "77" },
    },
  };
  const result = await persistStateRecordsAdmin(fakeDb(data), {
    state: "MI",
    pulledAt: "2026-12-29T14:00:00.000Z",
    pullWeek: "2026-W53",
    records: [
      oak,
      { ...oak, id: "MI_2", city: "" },
      { id: "MI_5", street: "5 Ash St" },
    ],
    sources: [],
  });
  expect(result.newCount).toBe(1);
  expect(Object.keys(data.publicRecords)).toEqual(["MI_5"]);
});

it("pulls only the states not pulled for a week", async () => {
  const now = new Date("2026-12-29T14:00:10Z");
  const db = fakeDb({
    publicRecordsMeta: {
      MI: { lastRunAt: "2026-12-26T14:00:00Z" },
      GA: { lastRunAt: "2026-12-22T14:00:40Z" },
      OH: { lastRunAt: "2026-12-29T09:00:00Z" },
      OK: { lastRunAt: "2026-12-01T09:00:00Z" },
    },
  });
  // GA was pulled seconds short of a week ago; WA never.
  expect(await statesDueForSync(now, db)).toEqual(["GA", "OK", "WA"]);
});

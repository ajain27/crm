import { beforeEach, expect, it, vi } from "vitest";
import { moveCallToDeal, openDialContact } from "./dialContactStore";

// Documents by path, with just enough of Firestore over them.
const store = vi.hoisted(() => ({ docs: {} }));
vi.mock("./firestoreService", () => ({ db: {} }));
vi.mock("firebase/firestore", () => {
  const read = (path) => ({
    exists: () => path in store.docs,
    data: () => store.docs[path],
  });
  return {
    arrayUnion: vi.fn(),
    collection: vi.fn(),
    onSnapshot: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    doc: (_db, ...path) => path.join("/"),
    getDoc: async (path) => read(path),
    setDoc: async (path, data) => {
      store.docs[path] = data;
    },
    runTransaction: (_db, run) =>
      run({
        get: async (path) => read(path),
        update: (path, fields) => {
          store.docs[path] = { ...store.docs[path], ...fields };
        },
      }),
  };
});

const call = {
  address: "1 Oak St, Detroit, MI",
  line: "Call to Alan (1/1): Ok",
};
const other = {
  address: "2 Elm St, Detroit, MI",
  line: "Call to Alan (1/2): No",
};

beforeEach(() => {
  store.docs = {
    "dialContacts/c1": { pendingCalls: [call, other] },
    "properties/d1": { address: "1 Oak St", notes: "From On Market Deals" },
  };
});

it("puts the call at the top of the deal's notes, once", async () => {
  await moveCallToDeal("c1", "d1", call);
  await moveCallToDeal("c1", "d1", call);
  expect(store.docs["properties/d1"]).toEqual({
    address: "1 Oak St",
    notes: "Call to Alan (1/1): Ok\n\nFrom On Market Deals",
  });
  expect(store.docs["dialContacts/c1"].pendingCalls).toEqual([other]);
});

it("keeps the call waiting when the deal is gone", async () => {
  await moveCallToDeal("c1", "gone", call);
  expect(store.docs["dialContacts/c1"].pendingCalls).toEqual([call, other]);
});

it("keeps an older call's home when the agent is called about another", async () => {
  store.docs["dialContacts/u1_13135550100"] = {
    name: "Alan",
    source: "On Market Deals",
    address: call.address,
    notes: "Call 1 (1/1): Ok",
  };
  await openDialContact("u1", {
    phone: "+13135550100",
    name: "Alan",
    source: "On Market Deals",
    address: other.address,
  });
  expect(store.docs["dialContacts/u1_13135550100"]).toMatchObject({
    address: other.address,
    pendingCalls: [call],
  });
});

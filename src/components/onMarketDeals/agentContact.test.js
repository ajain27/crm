import { expect, it } from "vitest";
import {
  clubByAgent,
  clubsOnPage,
  readAgentForm,
  withAgentDetails,
} from "./agentContact";

const typed = {
  name: "Ann",
  phones: ["(734) 555-0100", "(313) 555-0199"],
  email: "a@b.co",
};

it("adds what was typed to the listed agent, one row per number", () => {
  const broker = { role: "Brokerage", name: "KW", phone: "2485550100" };
  const rows = withAgentDetails(
    [{ role: "Listing agent", name: "Paul", phone: "734-555-0100" }, broker],
    typed,
  );
  expect(rows.map((c) => [c.name, c.phone, c.email])).toEqual([
    ["Paul", "734-555-0100", "a@b.co"],
    ["Paul", "(313) 555-0199", ""],
    ["KW", "2485550100", undefined],
  ]);
});

it("makes an agent when the page lists none, and leaves the rest alone", () => {
  expect(withAgentDetails([], typed)[0]).toMatchObject({
    role: "Listing agent",
    name: "Ann",
  });
  const found = [{ role: "Brokerage" }];
  expect(withAgentDetails(found, { name: "", phones: [], email: "" })).toBe(
    found,
  );
});

it("checks the numbers and email", () => {
  const form = { name: "", phones: ["734"], email: "" };
  expect(readAgentForm(form).error).toBeTruthy();
  expect(
    readAgentForm({ ...form, phones: [""], email: "x" }).error,
  ).toBeTruthy();
  expect(
    readAgentForm({ ...form, phones: ["17345550100", "734-555-0100", ""] })
      .agent.phones,
  ).toEqual(["(734) 555-0100"]);
});

it("puts one agent's homes together, also when a page splits them", () => {
  const homes = [
    { id: 1, agentName: "Paul Endres" },
    { id: 2, agentName: "" },
    { id: 3, agentName: "PAUL  ENDRES." },
    { id: 4, agentName: "Ann Lee" },
    { id: 5, agentName: "" },
  ];
  const clubs = clubByAgent(homes);
  expect(clubs.map((c) => [c.agent, c.homes.map((h) => h.id)])).toEqual([
    ["Paul Endres", [1, 3]],
    ["", [2]],
    ["", [4]],
    ["", [5]],
  ]);
  expect(clubsOnPage(clubs, [homes[2], homes[1]])).toMatchObject([
    { agent: "Paul Endres", total: 2, homes: [{ id: 3 }] },
    { agent: "", homes: [{ id: 2 }] },
  ]);
});

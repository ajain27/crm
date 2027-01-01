import { expect, it } from "vitest";
import { readAgentForm, withAgentDetails } from "./agentContact";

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

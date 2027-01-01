import { formatUsPhone } from "../../utils/publicRecordsShared";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

// The agent details a user typed on a home, kept in its listingNotes
// document as `agent`: { name, phones: [], email }.

const isAgent = (c) => /agent/i.test(c.role || "");

export const tenDigits = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10}$)/, "");

export const hasAgentDetails = (agent) =>
  Boolean(agent?.name || agent?.email || agent?.phones?.length);

// The listing's agent as its page gives them, if it does.
export const listedAgent = (found) => found.find(isAgent) || null;

// Whether the page left out how to reach the agent.
export const missesAgentDetails = (found) =>
  !found.some((c) => c.phone) || !found.some((c) => c.email);

// Everyone to contact about a home: the contacts its page lists, with what
// the user typed added to the agent. Each extra number is its own contact,
// so it gets its own Call and Chat.
export function withAgentDetails(found, agent) {
  if (!hasAgentDetails(agent)) return found;
  const listed = listedAgent(found);
  const base = {
    role: ON_MARKET_DEALS_TEXT.listingAgent,
    ...listed,
    name: listed?.name || agent.name || "",
    email: agent.email || listed?.email || "",
  };
  const phones = [listed?.phone, ...(agent.phones || [])].filter(
    (phone, i, all) =>
      phone && all.findIndex((p) => tenDigits(p) === tenDigits(phone)) === i,
  );
  const rows = (phones.length ? phones : [""]).map((phone, i) => ({
    ...base,
    phone,
    email: i === 0 ? base.email : "",
  }));
  return listed
    ? found.flatMap((c) => (c === listed ? rows : [c]))
    : [...rows, ...found];
}

// Checks what was typed: { agent } ready to save, or { error }.
export function readAgentForm({ name, phones, email }) {
  const typed = phones.map((p) => p.trim()).filter(Boolean);
  if (typed.some((p) => tenDigits(p).length !== 10)) {
    return { error: ON_MARKET_DEALS_TEXT.enterTenDigitPhone };
  }
  const address = email.trim();
  if (address && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return { error: ON_MARKET_DEALS_TEXT.enterValidEmail };
  }
  return {
    agent: {
      name: name.trim(),
      phones: [...new Set(typed.map(formatUsPhone))],
      email: address,
    },
  };
}

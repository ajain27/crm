import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("../../firebase/smsStore", () => {
  const sub = (name) => (fn) => {
    store[name] = fn;
    return () => {};
  };
  return {
    subscribeToInboundSms: sub("inbound"),
    subscribeToSentSms: sub("homes"),
    subscribeToSmsReads: (userId, fn) => sub("reads")(fn),
    saveSmsThreadRead: store.save,
    subscribeToSmsThread: (phones, fn) => {
      store.thread = fn;
      return () => {};
    },
  };
});
vi.mock("../../services/smsService", () => ({ requestSendSms: vi.fn() }));

const { default: UnreadSmsProvider } = await import("./UnreadSmsProvider");
const { default: UnreadSmsBadge, ListingUnreadBadge } =
  await import("./UnreadSmsBadge");
const { default: SmsPills, ListingSmsPills } = await import("./SmsPills");
const { default: SmsChatPanel } = await import("./SmsChatPanel");

const reply = (id, threadKey, minute) => ({
  id,
  threadKey,
  direction: "inbound",
  body: id,
  createdAt: `2027-01-01T10:0${minute}:00.000Z`,
});
const A = "3135550100";
const B = "3135550199";

function App({ chat, enabled = true }) {
  return (
    <UnreadSmsProvider userId="u1" enabled={enabled}>
      <div data-testid="lead">
        <UnreadSmsBadge phones={["(313) 555-0100", "313-555-0100", null]} />
      </div>
      <div data-testid="home">
        <ListingUnreadBadge address="12 Oak St, Detroit, MI 48227" />
      </div>
      <div data-testid="other">
        <ListingUnreadBadge address="14 Elm St, Detroit, MI 48227" />
      </div>
      {chat && <SmsChatPanel phones={chat} />}
    </UnreadSmsProvider>
  );
}
const load = (inbound, reads = {}, homes = []) =>
  act(async () => {
    store.inbound(inbound);
    store.homes(homes);
    store.reads(reads);
  });
const shown = (id) => screen.getByTestId(id).textContent;

describe("unread text replies", () => {
  beforeEach(() => store.save.mockReset().mockResolvedValue());

  it("counts a lead's replies since they were last read", async () => {
    render(<App />);
    await act(async () => store.inbound([reply("a", A, 1)]));
    // Not before it's known what was read.
    expect(shown("lead")).toBe("");
    const all = [reply("a", A, 1), reply("b", A, 2), reply("c", A, 3)];
    await load(all);
    expect(shown("lead")).toBe("3 unread");
    await load(all, { [A]: all[0].createdAt });
    expect(shown("lead")).toBe("2 unread");
  });

  it("puts an agent's reply on the home they were last texted about", async () => {
    render(<App />);
    const sent = (address, minute) => ({
      ...reply("s", B, minute),
      direction: "outbound",
      recordType: "on-market",
      address,
    });
    await load([reply("a", B, 3)], {}, [
      sent("14 Elm St, Detroit, MI 48227", 1),
      sent("12 Oak St, Detroit, MI 48227", 2),
      sent("14 Elm St, Detroit, MI 48227", 4),
    ]);
    expect(shown("home")).toBe("1 unread");
    expect(shown("other")).toBe("");
  });

  it("opens the chat on the number that replied, and marks it read", async () => {
    const { rerender } = render(<App />);
    const all = [reply("a", A, 1), reply("b", A, 2)];
    await load(all);
    rerender(<App chat={[B, A]} />);
    expect(screen.getByRole("tab", { selected: true })).toHaveTextContent(
      "313-555-0100",
    );
    expect(store.save).not.toHaveBeenCalled();
    await act(async () => store.thread(all));
    expect(store.save).toHaveBeenCalledWith("u1", A, all[1].createdAt);
    expect(shown("lead")).toBe("");
    // A new reply after that counts again, until it's on screen.
    await act(async () => store.inbound([...all, reply("c", A, 5)]));
    expect(shown("lead")).toBe("1 unread");
  });

  it("says who was texted: a lead by number, a home by address", async () => {
    render(
      <UnreadSmsProvider userId="u1" enabled>
        <div data-testid="lead">
          <SmsPills phones={["(313) 555-0100"]} />
        </div>
        <div data-testid="home">
          <ListingSmsPills address="12 Oak St, Detroit, MI 48227" />
        </div>
        <div data-testid="other">
          <ListingSmsPills address="14 Elm St, Detroit, MI 48227" />
        </div>
      </UnreadSmsProvider>,
    );
    const to = (threadKey, recordType, address) => ({
      ...reply("s", threadKey, 1),
      direction: "outbound",
      recordType,
      address,
    });
    // A reply alone isn't a text sent.
    await load([reply("a", A, 1)]);
    expect(shown("lead")).toBe("1 unread");
    await load([], {}, [
      to(A, "lead", "14 Elm St, Detroit, MI 48227"),
      to(B, "on-market", "12 Oak St, Detroit, MI 48227"),
    ]);
    expect(shown("lead")).toBe("Texted");
    expect(screen.getAllByTitle("Last texted 1/1/2027")).toHaveLength(2);
    expect(shown("home")).toBe("Texted");
    expect(shown("other")).toBe("");
  });

  it("is off for users without text messages", async () => {
    store.inbound = undefined;
    render(<App enabled={false} />);
    expect(store.inbound).toBeUndefined();
    expect(shown("lead")).toBe("");
  });
});

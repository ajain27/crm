import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const storeMocks = vi.hoisted(() => ({
  subscribeToSmsThread: vi.fn(),
}));
const serviceMocks = vi.hoisted(() => ({
  requestSendSms: vi.fn(),
}));

vi.mock("../../firebase/smsStore", () => storeMocks);
vi.mock("../../services/smsService", () => serviceMocks);

const { default: SmsChatPanel } = await import("./SmsChatPanel");

describe("SmsChatPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.subscribeToSmsThread.mockImplementation((_phones, onChange) => {
      onChange([
        {
          id: "m1",
          direction: "inbound",
          body: "Yes, I am interested in an offer.",
          status: "received",
          createdAt: "2026-12-30T17:00:00.000Z",
        },
      ]);
      return () => {};
    });
    serviceMocks.requestSendSms.mockResolvedValue({
      message: {
        id: "m2",
        direction: "outbound",
        body: "Great! When can we talk?",
        status: "sent",
        createdAt: "2026-12-30T17:01:00.000Z",
      },
    });
  });

  it("renders incoming messages and sends outbound replies", async () => {
    render(
      <SmsChatPanel
        phones={["(313) 555-0199", "(313) 555-0200"]}
        userId="u1"
        recordType="lead"
        recordId="lead-1"
        address="123 Main St"
        contactName="John Smith"
      />,
    );

    expect(
      screen.getByText("Yes, I am interested in an offer."),
    ).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Text 313-555-0199/i);
    fireEvent.change(input, { target: { value: "Great! When can we talk?" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/i }));

    await waitFor(() => {
      expect(serviceMocks.requestSendSms).toHaveBeenCalledWith({
        userId: "u1",
        to: "(313) 555-0199",
        body: "Great! When can we talk?",
        recordType: "lead",
        recordId: "lead-1",
        address: "123 Main St",
        contactName: "John Smith",
      });
      expect(screen.getByText("Great! When can we talk?")).toBeInTheDocument();
    });
  });

  it("shows empty prompt when record has no phone number", () => {
    render(<SmsChatPanel phones={[]} userId="u1" />);
    expect(
      screen.getByText(/Add a phone number to this record/i),
    ).toBeInTheDocument();
  });

  it("prefills an intro message asking if the property is available on a new thread", () => {
    storeMocks.subscribeToSmsThread.mockImplementation((_phones, onChange) => {
      onChange([]);
      return () => {};
    });
    render(
      <SmsChatPanel
        phones={["(626) 823-2616"]}
        userId="u1"
        recordType="lead"
        recordId="lead-2"
        address="17593 Miller Ave, Fontana, CA 92336"
        contactName="Keith Tanh"
      />,
    );
    const input = screen.getByPlaceholderText(/Text 626-823-2616/i);
    expect(input).toHaveValue(
      "Hi, I'm reaching out about your property at 17593 Miller Ave, Fontana, CA 92336. Is it still available? This is my text-only number — if you'd like to call me, please call 347-450-3572.",
    );
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DialProvider from "./DialProvider";
import DialLink from "./DialLink";
import {
  openDialContact,
  saveDialContactCall,
} from "../../../firebase/dialContactStore";

vi.mock("../../../firebase/dialContactStore", () => ({
  openDialContact: vi.fn(),
  saveDialContactCall: vi.fn().mockResolvedValue(),
}));
const dialer = vi.hoisted(() => ({ props: null }));
vi.mock("./PowerDialer", () => ({
  default: (props) => {
    dialer.props = props;
    return <div>Power Dialer: {props.getLead().sellerName}</div>;
  },
}));

const agent = { name: "Donna", address: "1 Oak St, Butler, GA 31006" };
const app = (enabled = true, phone = "706-563-6512 x4") =>
  render(
    <DialProvider currentUser={{ id: "u1" }} enabled={enabled}>
      <DialLink phone={phone} contact={agent} />
    </DialProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  dialer.props = null;
  openDialContact.mockImplementation(async (userId, contact) => ({
    ...contact,
    id: "u1_17065636512",
    callCount: 1,
    notes: "Call 1: No answer",
  }));
});

describe("DialProvider", () => {
  it("saves the contact, dials it, and keeps the call's notes", async () => {
    app();
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(openDialContact).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ ...agent, phone: "+17065636512" }),
    );
    expect(screen.getByText("Power Dialer: Donna")).toBeInTheDocument();
    expect(dialer.props.queue[0].id).toBe("contact:u1_17065636512");

    await act(async () =>
      dialer.props.onLog(dialer.props.queue[0], {
        outcome: "talked",
        notes: "Still available",
        phoneResults: { 7065636512: "talked" },
      }),
    );
    expect(saveDialContactCall).toHaveBeenCalledWith(
      "u1_17065636512",
      expect.objectContaining({
        callCount: 2,
        notes: expect.stringMatching(
          /^Call 1: No answer\nCall 2 .*Still available$/,
        ),
      }),
    );
    act(() => dialer.props.onClose());
    expect(screen.queryByText(/Power Dialer/)).toBeNull();
  });

  it("says so when a number can't be dialed", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    app(true, "555-0123");
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining("555-0123"));
    expect(openDialContact).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it("shows plain text to users who can't dial", () => {
    app(false);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

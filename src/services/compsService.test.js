import { describe, it, expect, vi, afterEach } from "vitest";
import { lotSqftFromText, requestRedfinUrl } from "./compsService";

const respond = (status, body) =>
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status < 400,
      status,
      json: async () => {
        if (body === undefined) throw new Error("not json");
        return body;
      },
    }),
  );

describe("lotSqftFromText", () => {
  it("reads sq ft or acres", () => {
    expect(lotSqftFromText("6,500")).toBe(6500);
    expect(lotSqftFromText("6500 sq ft")).toBe(6500);
    expect(lotSqftFromText("0.25 ac")).toBe(10890);
    expect(lotSqftFromText("1.5 acres")).toBe(65340);
    expect(lotSqftFromText("0.25")).toBe(10890);
    expect(lotSqftFromText("")).toBeNull();
    expect(lotSqftFromText(undefined)).toBeNull();
  });
});

describe("requestRedfinUrl", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks the comps service for the Redfin page and remembers it", async () => {
    const page =
      "https://www.redfin.com/IL/Chicago/11742-S-Harvard-Ave-60628/home/13062672";
    respond(200, { url: page });
    await expect(requestRedfinUrl("11742 S Harvard Ave")).resolves.toBe(page);
    await expect(requestRedfinUrl("11742 S Harvard Ave")).resolves.toBe(page);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      address: "11742 S Harvard Ave",
      redfinLink: true,
    });
  });

  it("is null when there's no page or the search fails", async () => {
    respond(200, { url: null });
    await expect(requestRedfinUrl("1 Nowhere Rd")).resolves.toBeNull();
    respond(502);
    await expect(requestRedfinUrl("1 Nowhere Rd")).resolves.toBeNull();
  });
});

import { bannerFor } from "./bannerCopy";

const as = (kind: string, side: "CUSTOMER" | "HANDYMAN", trade = "PLUMBER") =>
  bannerFor({
    kind,
    side,
    by: side === "CUSTOMER" ? "HANDYMAN" : "CUSTOMER",
    trade,
  });

describe("banner copy", () => {
  it.each([
    ["MESSAGE", "CUSTOMER", "New message", false, "/job/[id]/messages"],
    ["MESSAGE", "HANDYMAN", "New message", false, "/work/[id]/messages"],
    ["ACCEPTED", "CUSTOMER", "Handyman accepted your job", false, "/job/[id]"],
    ["QUOTE_SENT", "CUSTOMER", "Quote to approve", true, "/job/[id]"],
    ["ON_THE_WAY", "CUSTOMER", "On the way", false, "/job/[id]"],
    ["ARRIVED", "CUSTOMER", "Arrived", false, "/job/[id]"],
    ["DONE", "CUSTOMER", "Done: please confirm", true, "/job/[id]"],
    ["TIME_PROPOSED", "CUSTOMER", "New time proposed", true, "/job/[id]"],
    ["TIME_PROPOSED", "HANDYMAN", "New time proposed", true, "/work/[id]"],
    ["CONFIRMED", "HANDYMAN", "Job completed", false, "/work/[id]"],
    ["CANCELLED", "CUSTOMER", "Job cancelled", false, "/job/[id]"],
    ["CANCELLED", "HANDYMAN", "Job cancelled", false, "/work/[id]"],
    ["QUOTE_APPROVED", "HANDYMAN", "Quote approved", false, "/work/[id]"],
    ["OFFER_CHOSEN", "HANDYMAN", "You were chosen", false, "/work/[id]"],
    ["OFFER_NOT_CHOSEN", "HANDYMAN", "Another handyman was chosen", false, "/work"],
    ["OFFER_DECLINED", "HANDYMAN", "Your offer was declined", false, "/work"],
    ["JOB_OPEN", "HANDYMAN", "A new job is open", false, "/work"],
  ] as const)("%s for the %s", (kind, side, title, needsYou, path) => {
    expect(as(kind, side)).toMatchObject({ title, needsYou, path });
  });

  it("names the trade on the second line, and leaves it out when unknown", () => {
    expect(as("MESSAGE", "CUSTOMER", "ELECTRICIAN")?.subtitle).toBe(
      "Electrician job",
    );
    expect(as("MESSAGE", "CUSTOMER", "LOCKSMITH")?.subtitle).toBe(
      "Locksmith job",
    );
    expect(as("MESSAGE", "CUSTOMER", "")?.subtitle).toBeUndefined();
  });

  it("shows nothing for steps that aren't for that side, or that it doesn't know", () => {
    for (const [kind, side] of [
      ["ACCEPTED", "HANDYMAN"],
      ["JOB_OPEN", "CUSTOMER"],
      ["QUOTE_SENT", "HANDYMAN"],
      ["DONE", "HANDYMAN"],
      ["STARTED", "CUSTOMER"],
      ["PASSED", "CUSTOMER"],
      ["SOMETHING_NEW", "CUSTOMER"],
    ] as const) {
      expect(as(kind, side)).toBeUndefined();
    }
  });

  it("only ever says words from a fixed list: nothing from the signal but the trade", () => {
    const b = bannerFor({
      kind: "MESSAGE",
      side: "CUSTOMER",
      by: "HANDYMAN",
      trade: "PLUMBER",
      ...({
        body: "call 9123 4567",
        address: "1 Main St",
        name: "Samuel",
      } as object),
    } as never)!;
    expect(JSON.stringify(b)).not.toMatch(/9123|Main St|Samuel/);
  });
});

describe("licence banner copy", () => {
  it.each([
    ["APPROVED", "Licence approved", false],
    ["REJECTED", "Licence not approved", true],
    ["RENEWAL_APPROVED", "Licence renewal approved", false],
    ["RENEWAL_REJECTED", "Licence renewal not approved", true],
    ["REMINDER_60", "Licence expires soon", true],
    ["REMINDER_30", "Licence expires soon", true],
    ["REMINDER_7", "Licence expires soon", true],
    ["LAPSED", "Licence expired", true],
  ])("%s", (kind, title, needsYou) => {
    expect(bannerFor({ kind, trade: "PLUMBER" })).toMatchObject({ title, needsYou, subtitle: "Plumber", path: "/handyman" });
  });

  it("carries only the trade, and shows nothing for a kind it doesn't know", () => {
    expect(bannerFor({ kind: "APPROVED", trade: "NOPE" })?.subtitle).toBeUndefined();
    expect(bannerFor({ kind: "SOMETHING_NEW", trade: "PLUMBER" })).toBeUndefined();
  });
});

describe("offer banners", () => {
  it("a new offer says a plumber offered, needs you, and opens the job at its offers", () => {
    expect(as("OFFER_MADE", "CUSTOMER")).toMatchObject({ title: "A plumber offered to do your job", needsYou: true, path: "/job/[id]", params: { to: "offers" } });
    expect(as("OFFER_MADE", "CUSTOMER", "ELECTRICIAN")?.title).toBe("An electrician offered to do your job");
    expect(as("OFFER_MADE", "CUSTOMER", "")?.title).toBe("A handyman offered to do your job");
  });

  it("a quote on an offer", () => {
    expect(as("OFFER_QUOTED", "CUSTOMER")).toMatchObject({ title: "A plumber sent a quote", needsYou: true, path: "/job/[id]", params: { to: "offers" } });
  });

  it("carries no names, amounts or text", () => {
    expect(JSON.stringify(as("OFFER_MADE", "CUSTOMER"))).not.toMatch(/S\$|sam/i);
  });

  it("a message with an offer id opens that offer's chat; without, the job chat as before", () => {
    expect(bannerFor({ kind: "MESSAGE", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER", offerId: "Of000001" })).toMatchObject({ path: "/job/[id]/offers/[offerId]", params: { offerId: "Of000001" } });
    expect(as("MESSAGE", "CUSTOMER")?.path).toBe("/job/[id]/messages");
  });
});

describe("reminder banners", () => {
  it("done reminder: customer only, needs them, opens the job, no content", () => {
    const b = bannerFor({ kind: "DONE_NUDGE", side: "CUSTOMER", by: "SYSTEM", trade: "PLUMBER" });
    expect(b).toMatchObject({ title: "Please confirm the job is done", subtitle: "Plumber job", needsYou: true, path: "/job/[id]", icon: "alert" });
    expect(b?.params).toBeUndefined();
    expect(bannerFor({ kind: "DONE_NUDGE", side: "HANDYMAN", by: "SYSTEM", trade: "PLUMBER" })).toBeUndefined();
  });

  it("rating reminder: customer only, opens the job at its rating", () => {
    expect(bannerFor({ kind: "RATE_NUDGE", side: "CUSTOMER", by: "SYSTEM", trade: "ELECTRICIAN" })).toMatchObject({ title: "Leave a rating", needsYou: false, path: "/job/[id]", params: { to: "rating" }, icon: "star" });
    expect(bannerFor({ kind: "RATE_NUDGE", side: "HANDYMAN", by: "SYSTEM", trade: "PLUMBER" })).toBeUndefined();
  });
});

describe("job reminder banner", () => {
  it.each([
    ["CUSTOMER", "Reminder: your job is tomorrow", "/job/[id]"],
    ["HANDYMAN", "Reminder: you have a job tomorrow", "/work/[id]"],
  ] as const)("JOB_REMINDER for the %s: trade only", (side, title, path) => {
    const b = bannerFor({ kind: "JOB_REMINDER", side, by: "SYSTEM", trade: "PLUMBER" });
    expect(b).toMatchObject({ title, subtitle: "Plumber job", needsYou: false, path });
  });
});

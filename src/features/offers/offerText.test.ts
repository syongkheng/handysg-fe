import { ApiError } from "@/api/ApiError";
import { chooseMessage, jobsDoneText, licenceBadge, offerErrorMessage, offerEta, offerQuoteLine, offerRating, offersOn, offersToReview } from "./offerText";

describe("offer wording", () => {
  it.each([
    [{ average: 4.6, count: 12 }, "4.6 (12 ratings)"],
    [{ average: 5, count: 1 }, "5.0 (1 rating)"],
    [{ average: null, count: 3 }, "3 ratings"],
    [{ average: null, count: 0 }, "New"],
    [{ average: 4.2, count: 0 }, "New"],
  ])("rating %j reads %s", (rating, text) => expect(offerRating(rating)).toBe(text));

  it("badges a licence by trade, and none for NONE, null or a locksmith", () => {
    expect(licenceBadge("PUB", "PLUMBER")).toBe("Licensed plumber (PUB)");
    expect(licenceBadge("EMA", "ELECTRICIAN")).toBe("Licensed electrician (EMA)");
    expect(licenceBadge("NONE", "LOCKSMITH")).toBeUndefined();
    expect(licenceBadge(null, "PLUMBER")).toBeUndefined();
  });

  it("words the arrival estimate, for urgent offers only", () => {
    expect(offerEta(null)).toBeUndefined();
    expect(offerEta(30)).toBe("Can be there in about 30 minutes");
    expect(offerEta(60)).toBe("Can be there in about 1 hour");
    expect(offerEta(90)).toBe("Can be there in about 1.5 hours");
    expect(offerEta(180)).toBe("Can be there in about 3 hours");
  });

  it("words the quote and the jobs done", () => {
    expect(offerQuoteLine({ id: "Q", totalCents: 8500 })).toBe("S$85.00 including the call-out fee");
    expect(offerQuoteLine(null)).toBe("No quote yet");
    expect(jobsDoneText(1)).toBe("1 job done");
    expect(jobsDoneText(12)).toBe("12 jobs done");
  });

  it("tells what choosing does, with or without a quote", () => {
    expect(chooseMessage("sam", { id: "Q", totalCents: 8500 })).toMatch(/locked to them.*address.*other offers are declined\. Choosing also approves their quote of S\$85\.00\./);
    expect(chooseMessage("sam", null)).toMatch(/They will send a quote after you choose\.$/);
  });

  it("detects offers from the count on an open job only", () => {
    expect(offersOn({ status: "OPEN", offerCount: 0 })).toBe(true);
    expect(offersOn({ status: "OPEN" })).toBe(false);
    expect(offersOn({ status: "OPEN", offerCount: null })).toBe(false);
    expect(offersOn({ status: "ACCEPTED", offerCount: 2 })).toBe(false);
    expect(offersToReview({ status: "OPEN", offerCount: 3 })).toBe(3);
    expect(offersToReview({ status: "OPEN" })).toBe(0);
  });

  it.each([
    ["quote_changed", /changed their quote.*nothing was chosen/],
    ["handyman_too_busy", /can’t take the job right now\. Choose another/],
    ["offer_unavailable", /can’t take the job right now\. Choose another/],
    ["job_has_offers", /Decline all the offers/],
  ])("maps 409 %s to plain words", (code, text) => expect(offerErrorMessage(new ApiError(409, code, "raw"))).toMatch(text));

  it("falls back to the server's message for anything else", () => expect(offerErrorMessage(new ApiError(500, "x", "Server says no"))).toBe("Server says no"));
});

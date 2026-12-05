import { amountText, parseAmount } from "./amount";

describe("parseAmount", () => {
  it.each([
    ["", 0],
    ["  ", 0],
    ["0", 0],
    ["80", 8000],
    [" 80 ", 8000],
    ["39.5", 3950],
    ["39.50", 3950],
    ["39.", 3900],
    [".5", 50],
    ["0.05", 5],
    // Values that go wrong when multiplied as floating point.
    ["1.15", 115],
    ["8.29", 829],
    ["1234567.89", 123456789],
  ])("%j → %i cents", (text, cents) => {
    expect(parseAmount(text)).toBe(cents);
  });

  it.each(["-1", "1,200", "1.234", "12a", "S$12", ".", "1e3", "12345678", "1..2"])("refuses %j", (text) => {
    expect(parseAmount(text)).toBeUndefined();
  });

  it("round-trips an earlier amount", () => {
    expect(amountText(3950)).toBe("39.50");
    expect(parseAmount(amountText(829))).toBe(829);
  });
});

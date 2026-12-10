import { supportChannels } from "./supportChannels";

describe("supportChannels", () => {
  it("encodes characters that would change a mailto link", () => {
    const [email] = supportChannels({ email: "a+b?subject=x&bcc=y#z@handysg.sg" });
    expect(email.href).toBe("mailto:a%2Bb%3Fsubject%3Dx%26bcc%3Dy%23z@handysg.sg");
    expect(email.href).not.toMatch(/[?&#]/);
  });

  it("leaves a plain address as is, and lists only what is set", () => {
    expect(supportChannels({ email: "help@handysg.sg" }).map((c) => c.href)).toEqual(["mailto:help@handysg.sg"]);
    expect(supportChannels({})).toEqual([]);
  });
});

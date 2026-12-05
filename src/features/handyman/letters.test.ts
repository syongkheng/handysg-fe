import { countLetters } from "./letters";

it("agrees with the Unicode letter category for every code point", () => {
  const letter = new RegExp("\\p{L}", "u");
  const differs: string[] = [];
  for (let code = 0; code <= 0x10ffff; code++) {
    const char = String.fromCodePoint(code);
    if ((countLetters(char) === 1) !== letter.test(char)) differs.push(code.toString(16));
  }
  expect(differs.slice(0, 20)).toEqual([]);
});

/** A message: plain text, or `{ one, other }` for a count. Placeholders are written `{name}`. */
export type Msg = string | { readonly one: string; readonly other: string };

export type Shape<E> = { readonly [K in keyof E]: E[K] extends string ? string : { readonly one: string; readonly other: string } };

/**
 * One area's messages in all four languages, side by side so a reviewer sees them together. The English
 * entry fixes the keys and placeholders; the compiler then insists the others have the same keys.
 * Plural entries need both forms in every language (zh and ms have one form: write the same text twice).
 */
export function defineMessages<const E extends Record<string, Msg>>(m: {
  en: E;
  zh: NoInfer<Shape<E>>;
  ms: NoInfer<Shape<E>>;
  ta: NoInfer<Shape<E>>;
}) {
  return m;
}

/** The names inside `{...}` in a message (the `one` form for a plural, without `count`). */
export type Placeholders<S> = S extends string
  ? S extends `${infer _A}{${infer P}}${infer R}`
    ? P | Placeholders<R>
    : never
  : S extends { readonly one: infer O }
    ? Exclude<Placeholders<O>, "count">
    : never;

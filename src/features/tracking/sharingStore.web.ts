/** Web never shares a location, so there is nothing to resume. */
export const sharingStore = {
  get: async (): Promise<string | null> => null,
  set: async (_jobId: string) => {},
  clear: async () => {},
};

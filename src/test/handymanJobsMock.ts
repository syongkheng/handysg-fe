/** jest.mock factory body for @/api/handymanJobs. On its own: it must not import what it mocks. */
export const handymanJobsMockFactory = () => ({
  ...jest.requireActual("@/api/handymanJobs"),
  handymanJobsApi: Object.fromEntries(["available", "availableCount", "list", "held", "get", "accept", "pass", "quote", "onTheWay", "arrived", "start", "done", "release", "rate", "proposeTime", "answerTime", "offer", "withdrawOffer", "offers", "offerQuote"].map((k) => [k, jest.fn()])),
});

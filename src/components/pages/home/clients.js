/** Pricing tells the demo form how many clients the coach picked, so they answer it once. */
export const CLIENTS_EVENT = "so7ba:landing-clients";

export const clientBand = count => (count <= 15 ? "b15" : count <= 40 ? "b40" : count <= 100 ? "b100" : "more");

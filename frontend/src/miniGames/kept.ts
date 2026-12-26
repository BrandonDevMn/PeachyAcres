// What a round has earned and hasn't been given yet, kept on the phone until it is (docs/design/mini-games.md MINI-5).

export interface Kept {
  roundId: string;
  kept: number[];
}
export const keptKey = (farmer: string) => `peachy-round:${farmer.toLowerCase()}`;

export const passType = "pass.com.carcraftautobodytowing.rewards";
export const team = "4S2C7NQYM2";
export type Card = {
  code: string;
  paid: number;
  bonus: number;
  redeemed: number;
  changed: number;
};
export function summary(m: Card) {
  const earned = Math.floor(m.paid / 3);
  return {
    balance: "$" + 100 * (earned + m.bonus - m.redeemed),
    step: m.paid % 3 || (earned > m.redeemed ? 3 : 0),
  };
}

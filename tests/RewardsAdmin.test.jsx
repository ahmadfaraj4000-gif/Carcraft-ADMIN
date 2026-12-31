// @vitest-environment jsdom
import { afterEach, beforeEach, test, vi, expect } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import RewardsAdmin from "../src/components/RewardsAdmin";
const state = vi.hoisted(() => ({ paid: 2, mutate: vi.fn() }));
vi.mock("convex/react", () => ({
  useMutation: () => state.mutate,
  useQuery: (_, args) =>
    args.member
      ? {
          access: "test",
          history: [{ _id: "e1", kind: "pending", referred: "c1", updated: 1 }],
        }
      : [
          {
            _id: "m1",
            name: "Test Member",
            code: "CC-TEST",
            paid: state.paid,
            bonus: 0,
            redeemed: 0,
            changed: 1,
          },
        ],
}));
const button = (name) => screen.getByRole("button", { name });
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  state.paid = 2;
  state.mutate.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function openMember() {
  render(<RewardsAdmin customers={[{ _id: "c1", name: "Friend" }]} />);
  fireEvent.click(button(/Test Member/));
}
test("member summary keeps the card and other secondary actions behind More", () => {
  openMember();
  expect(screen.getByText(/2\/3 paid referrals/)).toBeTruthy();
  expect(button("Redeem $100").disabled).toBe(true);
  expect(screen.queryByRole("article")).toBeNull();
  fireEvent.click(button("More actions"));
  for (const name of [
    "View customer card",
    "Restore Wallet card",
    "Grant $100 manually",
    "View payout history",
  ])
    expect(button(name)).toBeTruthy();
  fireEvent.click(button("View customer card"));
  expect(screen.getByRole("article")).toBeTruthy();
});
test("pending referral requires a paid invoice before credit", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  openMember();
  fireEvent.click(button("Confirm paid"));
  const confirm = within(screen.getByRole("dialog")).getByRole("button", {
    name: "Confirm paid",
  });
  expect(confirm.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Paid invoice number"), {
    target: { value: "INV1" },
  });
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({
      event: "e1",
      decision: "paid",
      invoice: "INV1",
    }),
  );
});
test("redeeming records a payout reference and uses the current version", async () => {
  state.paid = 3;
  openMember();
  fireEvent.click(button("Redeem $100"));
  fireEvent.change(screen.getByLabelText("Payout reference"), {
    target: { value: "Receipt 1" },
  });
  fireEvent.click(button("Record $100 payout"));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({
      member: "m1",
      version: 1,
      note: "Receipt 1",
      kind: "redeemed",
    }),
  );
});

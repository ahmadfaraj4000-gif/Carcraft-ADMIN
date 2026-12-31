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
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(button("Credit referral"));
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
test("Keep referral restores the invoice and cancellation only runs after review", async () => {
  openMember();
  fireEvent.click(button("Confirm paid"));
  fireEvent.change(screen.getByLabelText("Paid invoice number"), {
    target: { value: "INV-42" },
  });
  fireEvent.click(button("Cancel referral"));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  fireEvent.click(button("Keep referral"));
  expect(screen.getByLabelText("Paid invoice number").value).toBe("INV-42");
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(button("Cancel referral"));
  fireEvent.click(button("Cancel referral"));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({
      event: "e1",
      decision: "cancelled",
    }),
  );
});
test("walk-in review keeps the draft and saves once", async () => {
  openMember();
  fireEvent.click(button("+ Add referral"));
  fireEvent.click(screen.getByText("Add a new walk-in"));
  fireEvent.change(screen.getByPlaceholderText("Full name"), {
    target: { value: "Test Friend" },
  });
  fireEvent.change(screen.getByPlaceholderText("Phone number"), {
    target: { value: "8605550134" },
  });
  fireEvent.click(button("Add pending referral"));
  fireEvent.click(button("Edit"));
  expect(screen.getByPlaceholderText("Full name").value).toBe("Test Friend");
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(button("Add pending referral"));
  fireEvent.click(button("Add referral"));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({
      member: "m1",
      newCustomer: { name: "Test Friend", phone: "8605550134" },
    }),
  );
  expect(state.mutate).toHaveBeenCalledTimes(1);
});
test("existing customer review supports returning to search", async () => {
  openMember();
  fireEvent.click(button("+ Add referral"));
  fireEvent.change(screen.getByLabelText("Referred customer name or phone"), {
    target: { value: "Friend" },
  });
  fireEvent.click(button(/Friend · Add pending/));
  fireEvent.click(button("Edit"));
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(button(/Friend · Add pending/));
  fireEvent.click(button("Add referral"));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({ member: "m1", referred: "c1" }),
  );
});
test("enrollment can be cancelled before creating a card", async () => {
  render(<RewardsAdmin customers={[{ _id: "c2", name: "New Member" }]} />);
  fireEvent.change(screen.getByLabelText("Search rewards"), {
    target: { value: "New Member" },
  });
  fireEvent.click(button(/New Member · Enroll customer/));
  fireEvent.click(button("Cancel"));
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.click(button(/New Member · Enroll customer/));
  fireEvent.click(button("Enroll customer"));
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith({ customer: "c2" }),
  );
});

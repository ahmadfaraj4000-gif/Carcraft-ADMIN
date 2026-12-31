import { expect, test, vi, afterEach } from "vitest";
import { convexTest } from "convex-test";
import schema from "../convex/schema";
import { api, internal } from "../convex/_generated/api";
import { summary } from "../convex/lib/rewardCard";
const modules = import.meta.glob("../convex/**/*.{ts,js}");
afterEach(() => vi.unstubAllEnvs());
async function setup() {
  vi.stubEnv("ADMIN_USERNAME", "admin@example.com");
  const t = convexTest(schema, modules);
  const user = await t.run((ctx) =>
    ctx.db.insert("users", { email: "admin@example.com" }),
  );
  const admin = t.withIdentity({ subject: user + "|session" });
  const join = { name: "Member", phone: "202-555-0100", bucket: "test" };
  const { access } = await t.mutation(internal.rewards.join, join);
  const [m] = await admin.query(api.rewards.list, {});
  return { admin, t, access: access!, member: m._id, join };
}
test("private enrollment, no public contacts, duplicate enrollment and self-referral blocked", async () => {
  const { admin, t, access, member, join } = await setup();
  await expect(t.query(api.rewards.list, {})).rejects.toThrow();
  await expect(
    t.mutation(api.rewards.refer, { member, newCustomer: join }),
  ).rejects.toThrow();
  expect(
    (await t.mutation(internal.rewards.join, join)).access,
  ).toBeUndefined();
  const card = await t.query(api.rewards.view, { access });
  expect(card).not.toHaveProperty("phone");
  expect(await t.query(api.rewards.view, { access: card!.code })).toBeNull();
  await expect(
    admin.mutation(api.rewards.refer, {
      member,
      newCustomer: { name: join.name, phone: join.phone },
    }),
  ).rejects.toThrow(/themselves/);
});
test("payment confirmations without invoices qualify, two cycles, duplicate and stale payout protection", async () => {
  const { admin, t, access, member } = await setup();
  const view = async () => (await t.query(api.rewards.view, { access }))!;
  for (let i = 0; i < 6; i++) {
    const event = await admin.mutation(api.rewards.refer, {
      member,
      newCustomer: { name: "Friend " + i, phone: "202555011" + i },
    });
    expect((await view()).paid).toBe(i);
    if (i)
      await expect(
        admin.mutation(api.rewards.resolveReferral, {
          event,
          decision: "paid",
          invoice: "A-0",
        }),
      ).rejects.toThrow(/already/);
    await admin.mutation(api.rewards.resolveReferral, {
      event,
      decision: "paid",
      ...(i === 0 ? { invoice: "a0" } : {}),
    });
    await expect(
      admin.mutation(api.rewards.resolveReferral, {
        event,
        decision: "paid",
      }),
    ).rejects.toThrow();
    expect(summary(await view()).balance).toBe(
      "$" + 100 * Math.floor((i + 1) / 3),
    );
  }
  const payout = {
    member,
    kind: "redeemed" as const,
    note: "Receipt",
    version: (await view()).changed,
  };
  await admin.mutation(api.rewards.adjust, payout);
  await expect(admin.mutation(api.rewards.adjust, payout)).rejects.toThrow(
    /changed/,
  );
  expect(summary(await view()).balance).toBe("$100");
});
test("manual grant, cancellation, and redemption never inflate the referral count", async () => {
  const { admin, t, access, member } = await setup();
  const act = async (kind: "bonus" | "redeemed") =>
    admin.mutation(api.rewards.adjust, {
      member,
      kind,
      note: "Reference",
      version: (await t.query(api.rewards.view, { access }))!.changed,
    });
  const event = await admin.mutation(api.rewards.refer, {
    member,
    newCustomer: { name: "Friend", phone: "2025550199" },
  });
  await admin.mutation(api.rewards.resolveReferral, {
    event,
    decision: "cancelled",
  });
  await expect(act("redeemed")).rejects.toThrow();
  await act("bonus");
  await act("redeemed");
  expect((await t.query(api.rewards.view, { access }))!.paid).toBe(0);
  await expect(act("redeemed")).rejects.toThrow();
});

const dayMs = 86400000;
async function reminderSetup() {
  vi.useFakeTimers();
  vi.stubEnv("PUSHOVER_API_TOKEN", "test-token");
  vi.stubEnv("PUSHOVER_USER_KEY", "test-admin");
  const post = vi.fn(
    async (_url: string, _options: RequestInit) => new Response('{"status":1}'),
  );
  vi.stubGlobal("fetch", post);
  const { t, admin, member } = await setup();
  const event = await admin.mutation(api.rewards.refer, {
    member,
    newCustomer: { name: "Friend", phone: "2025550180" },
  });
  const created = await t.run(
    async (ctx) => (await ctx.db.get(event))!._creationTime,
  );
  const send = (day: 7 | 10) =>
    t.action(internal.notifications.pendingReferral, { event, day });
  return { admin, t, member, event, created, post, send };
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
test("each pending referral gets jobs at 7 and 10 days, safe on backfill and duplicate delivery", async () => {
  const { t, event, created, post, send } = await reminderSetup();
  const jobs = await t.run((ctx) =>
    ctx.db.system.query("_scheduled_functions").collect(),
  );
  expect(jobs.map((j) => j.scheduledTime).sort()).toEqual(
    [7, 10].map((day) => Math.ceil(created + day * dayMs)),
  );
  expect(await t.mutation(internal.rewards.scheduleExisting, {})).toBe(0);
  await send(7);
  expect(post).not.toHaveBeenCalled();
  vi.setSystemTime(Math.ceil(created) + 7 * dayMs);
  await send(7);
  await send(7);
  await send(10);
  expect(post).toHaveBeenCalledTimes(1);
  const payload = post.mock.calls[0][1].body as URLSearchParams;
  expect(payload.get("message")).toContain("Friend was referred by Member");
  expect(payload.get("url")).toMatch(/\?rewards=CC-[0-9A-F]{8}$/);
  vi.setSystemTime(Math.ceil(created) + 10 * dayMs);
  await send(10);
  await send(10);
  expect(post).toHaveBeenCalledTimes(2);
  expect(await t.run((ctx) => ctx.db.get(event))).toMatchObject({
    reminder7: "sent",
    reminder10: "sent",
  });
});
test.each(["paid", "cancelled"] as const)(
  "day 10 skips referrals marked %s after day 7",
  async (decision) => {
    const { admin, event, created, send, post } = await reminderSetup();
    vi.setSystemTime(Math.ceil(created) + 7 * dayMs);
    await send(7);
    await admin.mutation(api.rewards.resolveReferral, { event, decision });
    vi.setSystemTime(Math.ceil(created) + 10 * dayMs);
    await send(10);
    expect(post).toHaveBeenCalledTimes(1);
  },
);
test("existing pending referral backfill ignores a cancelled referral and retains original deadlines", async () => {
  const { admin, t, member, event, created, send, post } =
    await reminderSetup();
  await admin.mutation(api.rewards.resolveReferral, {
    event,
    decision: "cancelled",
  });
  const old = await t.run(async (ctx) => {
    const first = await ctx.db.get(event);
    return ctx.db.insert("rewardEvents", {
      member,
      staff: first!.staff,
      kind: "pending",
      updated: Date.now(),
    });
  });
  vi.setSystemTime(Math.ceil(created) + dayMs);
  expect(await t.mutation(internal.rewards.scheduleExisting, {})).toBe(2);
  expect(await t.mutation(internal.rewards.scheduleExisting, {})).toBe(0);
  expect(await t.run((ctx) => ctx.db.get(old))).toMatchObject({
    reminder7: "queued",
    reminder10: "queued",
  });
  vi.setSystemTime(Math.ceil(created) + 11 * dayMs);
  await send(7);
  await send(10);
  expect(post).not.toHaveBeenCalled();
});
test("failed delivery retries without touching reward credits", async () => {
  const { t, event, created, send, post } = await reminderSetup();
  vi.setSystemTime(Math.ceil(created) + 7 * dayMs);
  post.mockResolvedValueOnce(new Response("Unavailable", { status: 503 }));
  await send(7);
  expect((await t.run((ctx) => ctx.db.get(event)))?.reminder7).toBe("queued");
  expect(
    await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect()),
  ).toHaveLength(3);
  await t.action(internal.notifications.pendingReferral, {
    event,
    day: 7,
    attempt: 1,
  });
  expect(await t.run((ctx) => ctx.db.get(event))).toMatchObject({
    kind: "pending",
    reminder7: "sent",
  });
});

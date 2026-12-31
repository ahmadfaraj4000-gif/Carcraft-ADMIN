import {
  mutation,
  query,
  internalQuery,
  internalMutation,
} from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { requireAdmin } from "./lib/requireAdmin";

function card(m: Doc<"rewardMembers">) {
  return {
    code: m.code,
    paid: m.paid,
    bonus: m.bonus,
    redeemed: m.redeemed,
    changed: m.changed,
  };
}
export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return (await ctx.db.query("rewardMembers").collect()).map((m) => ({
      ...card(m),
      name: m.name,
      phone: m.phone,
      customer: m.customer,
      _id: m._id,
    }));
  },
});
export const details = query({
  args: { member: v.id("rewardMembers") },
  handler: async (ctx, { member }) => {
    await requireAdmin(ctx);
    const m = await ctx.db.get(member);
    if (!m) return null;
    const history = await ctx.db
      .query("rewardEvents")
      .withIndex("by_member", (q) => q.eq("member", member))
      .collect();
    return {
      access: m.access,
      history: history.sort((a, b) => b.updated - a.updated),
    };
  },
});
export const enroll = mutation({
  args: { customer: v.id("customers") },
  handler: async (ctx, { customer }) => {
    await requireAdmin(ctx);
    const record = await ctx.db.get(customer);
    if (!record) throw new ConvexError("Customer missing.");
    const existing = await ctx.db
      .query("rewardMembers")
      .withIndex("by_customer", (q) => q.eq("customer", customer))
      .unique();
    if (existing) return existing._id;
    const phone = record.phone?.replace(/\D/g, "").slice(-10);
    if (
      phone?.length === 10 &&
      (await ctx.db
        .query("rewardMembers")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .first())
    )
      throw new ConvexError(
        "Search the phone number to use the existing rewards card.",
      );
    const code = "CC-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    if (
      await ctx.db
        .query("rewardMembers")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first()
    )
      throw new ConvexError("Please retry enrollment.");
    return ctx.db.insert("rewardMembers", {
      code,
      customer,
      phone: phone?.length === 10 ? phone : undefined,
      access: crypto.randomUUID(),
      passToken: crypto.randomUUID(),
      paid: 0,
      bonus: 0,
      redeemed: 0,
      changed: Date.now(),
    });
  },
});
export const refer = mutation({
  args: {
    member: v.id("rewardMembers"),
    referred: v.optional(v.id("customers")),
    newCustomer: v.optional(v.object({ name: v.string(), phone: v.string() })),
  },
  handler: async (ctx, { member, referred, newCustomer }) => {
    const staff = await requireAdmin(ctx);
    const m = await ctx.db.get(member);
    if (!referred && newCustomer) {
      const name = newCustomer.name.trim();
      const phone = newCustomer.phone
        .replace(/\D/g, "")
        .replace(/^1(?=\d{10}$)/, "");
      if (!name || name.length > 80 || phone.length !== 10)
        throw new ConvexError("Enter a name and 10-digit phone.");
      const customers = await ctx.db.query("customers").collect();
      if (
        customers.some((c) => c.phone?.replace(/\D/g, "").slice(-10) === phone)
      )
        throw new ConvexError(
          "Customer already exists. Search for their phone.",
        );
      referred = await ctx.db.insert("customers", {
        name,
        phone,
        source: "Referral",
        leadIds: [],
        appointmentIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    if (!referred) throw new ConvexError("Choose a customer.");
    const friend = await ctx.db.get(referred);
    if (!m || !friend) throw new ConvexError("Customer missing.");
    const owner = m.customer
      ? await ctx.db.get(m.customer)
      : { phone: m.phone, email: undefined };
    const phone = (s?: string) => s?.replace(/\D/g, "").slice(-10);
    const email = (s?: string) => s?.trim().toLowerCase();
    if (
      !owner ||
      m.customer === referred ||
      (phone(friend.phone) && phone(friend.phone) === phone(owner.phone)) ||
      (email(friend.email) && email(friend.email) === email(owner.email))
    )
      throw new ConvexError("A customer cannot refer themselves.");
    const contact = phone(friend.phone) || email(friend.email);
    if (contact) {
      const matches = await ctx.db
        .query("rewardEvents")
        .withIndex("by_contact", (q) => q.eq("contact", contact))
        .collect();
      if (matches.some((e) => e.kind !== "cancelled"))
        throw new ConvexError("This contact already has a referral.");
    }
    const prior = await ctx.db
      .query("rewardEvents")
      .withIndex("by_referred", (q) => q.eq("referred", friend._id))
      .collect();
    if (prior.some((e) => e.kind !== "cancelled"))
      throw new ConvexError("This customer already has a referral.");
    const event = await ctx.db.insert("rewardEvents", {
      member,
      referred,
      contact,
      staff,
      kind: "pending",
      updated: Date.now(),
    });
    await queueReminders(ctx, (await ctx.db.get(event))!);
    return event;
  },
});
async function update(
  ctx: MutationCtx,
  m: Doc<"rewardMembers">,
  key: "paid" | "bonus" | "redeemed",
) {
  const changed = Math.max(Date.now(), m.changed + 1);
  await ctx.db.patch(m._id, { [key]: m[key] + 1, changed });
  const devices = await ctx.db
    .query("rewardDevices")
    .withIndex("by_member", (q) => q.eq("member", m._id))
    .collect();
  for (const d of devices) {
    await ctx.db.patch(d._id, { tag: Math.max(d.tag + 1, changed) });
    await ctx.scheduler.runAfter(0, internal.rewardPass.notify, { id: d._id });
  }
  if (process.env.CC_GOOGLE_ENABLED === "true")
    await ctx.scheduler.runAfter(0, internal.rewardGoogle.sync, {
      member: m._id,
    });
}
export const resolveReferral = mutation({
  args: {
    event: v.id("rewardEvents"),
    invoice: v.optional(v.string()),
    decision: v.union(v.literal("paid"), v.literal("cancelled")),
  },
  handler: async (ctx, a) => {
    const confirmedBy = await requireAdmin(ctx);
    const e = await ctx.db.get(a.event);
    if (!e || e.kind !== "pending")
      throw new ConvexError("Referral already processed.");
    const m = await ctx.db.get(e.member);
    if (!m) throw new ConvexError("Member missing.");
    if (a.decision === "cancelled")
      return ctx.db.patch(e._id, {
        kind: "cancelled",
        confirmedBy,
        updated: Date.now(),
      });
    const invoice = a.invoice?.trim().toUpperCase().replace(/[\s-]/g, "");
    if (a.invoice !== undefined && (!invoice || invoice.length > 64))
      throw new ConvexError("Enter a valid paid invoice number.");
    if (
      invoice &&
      (await ctx.db
        .query("rewardEvents")
        .withIndex("by_invoice", (q) => q.eq("invoice", invoice))
        .first())
    )
      throw new ConvexError("Invoice already credited.");
    await ctx.db.patch(e._id, {
      invoice,
      confirmedBy,
      kind: "paid",
      updated: Date.now(),
    });
    await update(ctx, m, "paid");
  },
});
export const adjust = mutation({
  args: {
    member: v.id("rewardMembers"),
    kind: v.union(v.literal("bonus"), v.literal("redeemed")),
    note: v.string(),
    version: v.number(),
  },
  handler: async (ctx, a) => {
    const staff = await requireAdmin(ctx);
    const m = await ctx.db.get(a.member);
    if (!m || m.changed !== a.version)
      throw new ConvexError("Balance changed. Check the card and try again.");
    if (a.kind === "redeemed" && Math.floor(m.paid / 3) + m.bonus <= m.redeemed)
      throw new ConvexError("No reward available.");
    const note = a.note.trim();
    if (!note || note.length > 200)
      throw new ConvexError("Enter a reason or payout reference.");
    await ctx.db.insert("rewardEvents", {
      member: m._id,
      staff,
      kind: a.kind,
      note,
      updated: Date.now(),
    });
    await update(ctx, m, a.kind);
  },
});
export const view = query({
  args: { access: v.string() },
  handler: async (ctx, { access }) => {
    const m = await ctx.db
      .query("rewardMembers")
      .withIndex("by_access", (q) => q.eq("access", access))
      .unique();
    return m
      ? {
          ...card(m),
          apple:
            !!process.env.CC_WALLET_CERT &&
            !!process.env.CC_WALLET_KEY &&
            !!process.env.CC_WALLET_WWDR,
          google:
            process.env.CC_GOOGLE_ENABLED === "true" && !!process.env.CC_GOOGLE,
        }
      : null;
  },
});
export const passData = internalQuery({
  args: {
    access: v.optional(v.string()),
    code: v.optional(v.string()),
    token: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const m = a.access
      ? await ctx.db
          .query("rewardMembers")
          .withIndex("by_access", (q) => q.eq("access", a.access!))
          .unique()
      : await ctx.db
          .query("rewardMembers")
          .withIndex("by_code", (q) => q.eq("code", a.code!))
          .unique();
    if (!m || (!a.access && m.passToken !== a.token)) return null;
    return { ...card(m), passToken: m.passToken };
  },
});
export const current = internalQuery({
  args: { member: v.id("rewardMembers") },
  handler: async (ctx, a) => {
    const m = await ctx.db.get(a.member);
    return m ? card(m) : null;
  },
});
export const register = internalMutation({
  args: {
    device: v.string(),
    code: v.string(),
    token: v.string(),
    pushToken: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const m = await ctx.db
      .query("rewardMembers")
      .withIndex("by_code", (q) => q.eq("code", a.code))
      .unique();
    if (!m || m.passToken !== a.token) return 401;
    const prior = await ctx.db
      .query("rewardDevices")
      .withIndex("by_device", (q) =>
        q.eq("device", a.device).eq("member", m._id),
      )
      .unique();
    if (!a.pushToken) {
      if (prior) await ctx.db.delete(prior._id);
      return 200;
    }
    const data = {
      device: a.device,
      member: m._id,
      pushToken: a.pushToken,
      tag: Date.now(),
    };
    if (prior) {
      await ctx.db.patch(prior._id, data);
      return 200;
    }
    await ctx.db.insert("rewardDevices", data);
    return 201;
  },
});
export const updates = internalQuery({
  args: { device: v.string(), since: v.number() },
  handler: async (ctx, a) => {
    const devices = await ctx.db
      .query("rewardDevices")
      .withIndex("by_device", (q) => q.eq("device", a.device))
      .collect();
    const changed = devices.filter((d) => d.tag > a.since);
    if (!changed.length) return null;
    return {
      lastUpdated: String(Math.max(...changed.map((d) => d.tag))),
      serialNumbers: await Promise.all(
        changed.map(async (d) => (await ctx.db.get(d.member))!.code),
      ),
    };
  },
});
export const device = internalQuery({
  args: { id: v.id("rewardDevices") },
  handler: (ctx, a) => ctx.db.get(a.id),
});
export const stale = internalMutation({
  args: { id: v.id("rewardDevices"), pushToken: v.string() },
  handler: async (ctx, a) => {
    if ((await ctx.db.get(a.id))?.pushToken === a.pushToken)
      await ctx.db.delete(a.id);
  },
});

export const join = internalMutation({
  args: { name: v.string(), phone: v.string(), bucket: v.string() },
  handler: async (ctx, a) => {
    const name = a.name.trim();
    const phone = a.phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    if (!name || name.length > 70 || !/^\d{10}$/.test(phone))
      return { error: "Enter your name and a 10-digit phone number." };
    const now = Date.now();
    const limit = await ctx.db
      .query("rewardLimits")
      .withIndex("by_bucket", (q) => q.eq("bucket", a.bucket))
      .unique();
    if (limit && now - limit.start < 600000) {
      if (limit.count >= 20)
        return { error: "Please wait a few minutes before trying again." };
      await ctx.db.patch(limit._id, { count: limit.count + 1 });
    } else if (limit) await ctx.db.patch(limit._id, { start: now, count: 1 });
    else
      await ctx.db.insert("rewardLimits", {
        bucket: a.bucket,
        start: now,
        count: 1,
      });
    if (
      await ctx.db
        .query("rewardMembers")
        .withIndex("by_phone", (q) => q.eq("phone", phone))
        .first()
    )
      return {
        error:
          "If you already joined, open your saved card or ask staff to restore access.",
      };
    const code = "CC-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    if (
      await ctx.db
        .query("rewardMembers")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first()
    )
      return { error: "Please try again." };
    const access = crypto.randomUUID();
    await ctx.db.insert("rewardMembers", {
      name,
      phone,
      code,
      access,
      passToken: crypto.randomUUID(),
      paid: 0,
      bonus: 0,
      redeemed: 0,
      changed: now,
    });
    return { access };
  },
});

const dayMs = 24 * 60 * 60 * 1000;
const reminderArgs = {
  event: v.id("rewardEvents"),
  day: v.union(v.literal(7), v.literal(10)),
};

async function queueReminders(ctx: MutationCtx, event: Doc<"rewardEvents">) {
  if (event.kind !== "pending") return 0;
  let count = 0;
  for (const day of [7, 10] as const) {
    const field = day === 7 ? "reminder7" : "reminder10";
    if (event[field]) continue;
    const due = Math.ceil(event._creationTime + day * dayMs);
    if (due < Date.now()) continue;
    await ctx.scheduler.runAt(due, internal.notifications.pendingReferral, {
      event: event._id,
      day,
    });
    await ctx.db.patch(event._id, { [field]: "queued" });
    count++;
  }
  return count;
}

// One-time rollout for existing referrals. Safe to rerun without duplicating jobs.
export const scheduleExisting = internalMutation({
  args: {},
  handler: async (ctx) => {
    let scheduled = 0;
    const recent = await ctx.db
      .query("rewardEvents")
      .withIndex("by_creation_time", (q) =>
        q.gte("_creationTime", Date.now() - 10 * dayMs),
      )
      .collect();
    for (const event of recent) scheduled += await queueReminders(ctx, event);
    return scheduled;
  },
});

export const claimReminder = internalMutation({
  args: reminderArgs,
  handler: async (ctx, { event, day }) => {
    const e = await ctx.db.get(event);
    const field = day === 7 ? "reminder7" : "reminder10";
    if (
      !e ||
      e.kind !== "pending" ||
      e[field] !== "queued" ||
      Date.now() < Math.floor(e._creationTime + day * dayMs)
    )
      return null;
    const m = await ctx.db.get(e.member);
    if (!m) return null;
    const friend = e.referred ? await ctx.db.get(e.referred) : null;
    const owner = m.customer ? await ctx.db.get(m.customer) : null;
    await ctx.db.patch(event, { [field]: "sending" });
    return {
      code: m.code,
      customer: friend?.name?.slice(0, 80) || "Customer",
      member: (owner?.name || m.name || "Member").slice(0, 80),
    };
  },
});

export const finishReminder = internalMutation({
  args: { ...reminderArgs, sent: v.boolean(), attempt: v.number() },
  handler: async (ctx, { event, day, sent, attempt }) => {
    const e = await ctx.db.get(event);
    const field = day === 7 ? "reminder7" : "reminder10";
    if (!e || e[field] !== "sending") return;
    const retry = !sent && e.kind === "pending" && attempt < 3;
    await ctx.db.patch(event, {
      [field]: sent ? "sent" : retry ? "queued" : "failed",
    });
    if (retry)
      await ctx.scheduler.runAfter(
        60000 * 5 ** attempt,
        internal.notifications.pendingReferral,
        { event, day, attempt: attempt + 1 },
      );
  },
});

"use node";
import { SignJWT, importPKCS8 } from "jose";
import { type Card, summary } from "./lib/rewardCard";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
const issuer = "3388000000023283274",
  classId = issuer + ".carcraft_rewards",
  root = "https://admin.carcraftautobodytowing.com/rewards.html";

function credentials() {
  const c = JSON.parse(atob(process.env.CC_GOOGLE || "e30="));
  if (
    !/^\d{15,24}$/.test(issuer) ||
    c.project_id !== "carcraft-auto-wallet-7rje" ||
    c.client_email !==
      "carcraft-rewards@carcraft-auto-wallet-7rje.iam.gserviceaccount.com"
  )
    throw Error("Car Craft Wallet credentials required");
  return c;
}
let token = "",
  expiry = 0;
async function jwt(data: Record<string, unknown>, aud: string) {
  const cred = credentials();
  return new SignJWT(data)
    .setProtectedHeader({ alg: "RS256", kid: cred.private_key_id, typ: "JWT" })
    .setIssuer(cred.client_email)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(await importPKCS8(cred.private_key, "RS256"));
}
async function bearer() {
  if (token && expiry > Date.now()) return token;
  const url = "https://oauth2.googleapis.com/token";
  const assertion = await jwt(
    { scope: "https://www.googleapis.com/auth/wallet_object.issuer" },
    url,
  );
  const res = await fetch(url, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) throw Error("Google authorization failed " + res.status);
  const data = await res.json();
  expiry = Date.now() + (data.expires_in - 90) * 1000;
  token = data.access_token;
  return token;
}
async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(
    "https://walletobjects.googleapis.com/walletobjects/v1/" + path,
    {
      method,
      headers: {
        Authorization: "Bearer " + (await bearer()),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    },
  );
  if (res.status === 404 && method === "GET") return null;
  if (!res.ok) {
    const detail = await res.json();
    throw Error(
      "Google Wallet " +
        res.status +
        " " +
        detail.error?.message?.slice(0, 160),
    );
  }
  return res.json();
}
async function setup() {
  const owner = await api("issuer/" + issuer);
  if (owner?.name !== "Car Craft Auto")
    throw Error("Expected the Car Craft Auto issuer");
  const current = await api("loyaltyClass/" + classId);
  return (
    current ||
    (await api("loyaltyClass", "POST", {
      id: classId,
      issuerName: "Car Craft Auto",
      programName: "Car Craft Referral Rewards",
      programLogo: {
        sourceUri: {
          uri: process.env.CONVEX_SITE_URL + "/reward-art/brand.png",
        },
      },
      hexBackgroundColor: "#FFFFFF",
      reviewStatus: "UNDER_REVIEW",
      accountNameLabel: "Member",
      homepageUri: { uri: root, description: "Open my rewards card" },
      multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
    }))
  );
}

export const configure = internalAction({
  args: {},
  handler: async () => {
    const c = await setup();
    return { id: c.id, status: c.reviewStatus };
  },
});
async function googleCard(m: Card, save = false) {
  const id = issuer + ".carcraft_" + m.code.replace("-", "");
  const path = "loyaltyObject/" + id;
  const existing = await api(path);
  if (!existing && !save) return;
  const { step, balance } = summary(m);
  const fields = {
    accountName: m.code,
    accountId: m.code,
    loyaltyPoints: {
      label: "Paid referrals",
      balance: { string: step + " of 3" },
    },
    secondaryLoyaltyPoints: {
      label: "Available",
      balance: { string: balance },
    },
    barcode: { type: "QR_CODE", value: m.code, alternateText: m.code },
    heroImage: {
      sourceUri: {
        uri: process.env.CONVEX_SITE_URL + "/reward-art/google" + step + ".png",
      },
    },
    textModulesData: [
      {
        id: "terms",
        header: "$100 for every 3 paid referrals",
        body: "Show your QR code to staff. Referrals count after service is complete and paid. Ask the front desk to redeem.",
      },
    ],
  };
  if (existing) await api(path, "PATCH", fields);
  else
    await api("loyaltyObject", "POST", {
      id,
      classId,
      state: "ACTIVE",
      ...fields,
    });
  if (save)
    return (
      "https://pay.google.com/gp/v/save/" +
      (await jwt(
        {
          typ: "savetowallet",
          origins: [new URL(root).origin],
          payload: { loyaltyObjects: [{ id }] },
        },
        "google",
      ))
    );
}
export const save = internalAction({
  args: {
    code: v.string(),
    paid: v.number(),
    bonus: v.number(),
    redeemed: v.number(),
    changed: v.number(),
  },
  handler: async (_, m): Promise<string> => {
    const url = await googleCard(m, true);
    if (!url) throw Error("Save failed");
    return url;
  },
});
export const sync = internalAction({
  args: { member: v.id("rewardMembers"), attempt: v.optional(v.number()) },
  handler: async (ctx, a): Promise<void> => {
    const card = await ctx.runQuery(internal.rewards.current, {
      member: a.member,
    });
    if (!card) return;
    try {
      await googleCard(card);
      if (
        (await ctx.runQuery(internal.rewards.current, { member: a.member }))
          ?.changed !== card.changed
      )
        await ctx.scheduler.runAfter(0, internal.rewardGoogle.sync, {
          member: a.member,
        });
    } catch (e) {
      const attempt = a.attempt || 0;
      if (attempt >= 3) throw e;
      await ctx.scheduler.runAfter(
        10000 * 4 ** attempt,
        internal.rewardGoogle.sync,
        { member: a.member, attempt: attempt + 1 },
      );
    }
  },
});

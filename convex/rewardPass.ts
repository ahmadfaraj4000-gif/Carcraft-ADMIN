"use node";

import { connect } from "node:http2";
import { X509Certificate, createPrivateKey } from "node:crypto";
import { PKPass } from "passkit-generator";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { art } from "./lib/rewardArt";
import { passType, team, summary } from "./lib/rewardCard";
function credentials() {
  const decode = (key: string) =>
    Buffer.from(process.env["CC_WALLET_" + key] || "", "base64");
  const cert = decode("CERT"),
    key = decode("KEY"),
    wwdr = decode("WWDR");
  const x = new X509Certificate(cert);
  if (
    !x.subject.split("\n").includes("UID=" + passType) ||
    !x.subject.split("\n").includes("OU=" + team) ||
    !x.checkPrivateKey(createPrivateKey(key)) ||
    !x.verify(new X509Certificate(wwdr).publicKey) ||
    Date.parse(x.validTo) <= Date.now()
  )
    throw Error("Invalid Car Craft signing identity");
  return { cert, key, wwdr, team };
}

export const sign = internalAction({
  args: {
    code: v.string(),
    paid: v.number(),
    bonus: v.number(),
    redeemed: v.number(),
    changed: v.number(),
    passToken: v.string(),
  },
  handler: async (_, m): Promise<ArrayBuffer> => {
    const { cert, key, wwdr } = credentials();
    const { step, balance } = summary(m);
    const files: Record<string, Buffer> = {};
    for (const suffix of [".png", "@2x.png", "@3x.png"]) {
      for (const asset of ["icon", "logo", "strip"])
        files[asset + suffix] = Buffer.from(
          art[(asset === "strip" ? "step" + step : asset) + suffix],
          "base64",
        );
    }
    const pass = new PKPass(
      files,
      { signerCert: cert, signerKey: key, wwdr },
      {
        passTypeIdentifier: passType,
        teamIdentifier: team,
        organizationName: "Car Craft Auto",
        serialNumber: m.code,
        description: "Car Craft Referral Rewards",
        backgroundColor: "rgb(255, 255, 255)",
        foregroundColor: "rgb(20, 21, 24)",
        labelColor: "rgb(184, 32, 22)",
        authenticationToken: m.passToken,
        webServiceURL: process.env.CONVEX_SITE_URL + "/wallet",
        logoText: "Rewards",
      },
    );
    pass.type = "storeCard";
    pass.headerFields.push({
      key: "count",
      label: "REFERRALS",
      value: step + " of 3",
      changeMessage: "Car Craft paid referrals • %@",
    });
    pass.secondaryFields.push(
      { key: "offer", label: "3 PAID REFERRALS", value: "$100 reward" },
      {
        key: "balance",
        label: "AVAILABLE",
        value: balance,
        changeMessage: "Car Craft balance • %@",
      },
    );
    pass.backFields.push(
      {
        key: "terms",
        label: "Car Craft Referral Rewards",
        value:
          "Show your code to staff. Every three referred customers who complete and pay for service earn you $100. Ask the front desk to redeem.",
      },
      { key: "total", label: "Lifetime paid referrals", value: m.paid },
    );
    pass.setBarcodes({
      format: "PKBarcodeFormatQR",
      message: m.code,
      messageEncoding: "iso-8859-1",
      altText: m.code,
    });
    return Uint8Array.from(pass.getAsBuffer()).buffer;
  },
});
export const notify = internalAction({
  args: { id: v.id("rewardDevices"), attempt: v.optional(v.number()) },
  handler: async (ctx, a): Promise<void> => {
    const device = await ctx.runQuery(internal.rewards.device, { id: a.id });
    if (!device) return;
    const { cert, key } = credentials();
    const client = connect("https://api.push.apple.com", { cert, key });
    let status = 0;
    try {
      status = await new Promise<number>((resolve, reject) => {
        client.on("error", reject);
        client.setTimeout(8000, () => {
          client.destroy();
          reject(Error("APNs timeout"));
        });
        const req = client.request({
          ":method": "POST",
          ":path": "/3/device/" + device.pushToken,
          "apns-topic": passType,
          "apns-priority": "5",
          "apns-push-type": "background",
        });
        req.on("error", reject);
        req.on("response", (h) => resolve(Number(h[":status"])));
        req.end("{}");
      });
    } catch {
      status = 0;
    } finally {
      client.destroy();
    }
    if (status === 410)
      await ctx.runMutation(internal.rewards.stale, {
        id: a.id,
        pushToken: device.pushToken,
      });
    else if (status !== 200) {
      const attempt = a.attempt || 0;
      if (attempt < 3 && (status === 0 || status === 429 || status >= 500))
        await ctx.scheduler.runAfter(
          10000 * 4 ** attempt,
          internal.rewardPass.notify,
          { id: a.id, attempt: attempt + 1 },
        );
      else throw Error("Wallet update rejected: " + status);
    }
  },
});

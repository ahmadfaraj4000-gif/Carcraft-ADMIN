import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { passType } from "./lib/rewardCard";
import type { HttpRouter } from "convex/server";

import { art } from "./lib/rewardArt";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const empty = (status: number) => new Response(null, { status, headers });
function file(data: ArrayBuffer, changed: number) {
  return new Response(data, {
    headers: {
      ...headers,
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": 'inline; filename="CarCraft.pkpass"',
      "Last-Modified": new Date(changed).toUTCString(),
    },
  });
}

export function rewardRoutes(http: HttpRouter) {
  http.route({
    path: "/rewards/join",
    method: "POST",
    handler: httpAction(async (ctx, r) => {
      const body = await r.text();
      if (body.length > 1200) return empty(400);
      const params = new URLSearchParams(body);
      const ip =
        r.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "counter";
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode("rewards:" + ip),
      );
      const bucket = Array.from(new Uint8Array(digest)).join("-");
      const result = await ctx.runMutation(internal.rewards.join, {
        name: params.get("name") || "",
        phone: params.get("phone") || "",
        bucket,
      });
      return Response.json(result, {
        headers: {
          ...headers,
          "Access-Control-Allow-Origin":
            "https://admin.carcraftautobodytowing.com",
        },
      });
    }),
  });
  http.route({
    pathPrefix: "/reward-art/",
    method: "GET",
    handler: httpAction(async (_, r) => {
      const name = new URL(r.url).pathname.split("/").pop()!;
      if (!/^(brand|google[0-3])\.png$/.test(name)) return empty(404);
      return new Response(
        Uint8Array.from(atob(art[name]), (c) => c.charCodeAt(0)),
        {
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "public,max-age=86400",
          },
        },
      );
    }),
  });
  http.route({
    path: "/rewards/save",
    method: "POST",
    handler: httpAction(async (ctx, r) => {
      const body = new URLSearchParams(await r.text());
      const access = body.get("access") || "";
      if (access.length !== 36) return empty(401);
      const m = await ctx.runQuery(internal.rewards.passData, { access });
      if (!m) return empty(401);
      try {
        if (body.get("platform") === "apple")
          return file(
            await ctx.runAction(internal.rewardPass.sign, m),
            m.changed,
          );
        if (
          body.get("platform") === "google" &&
          process.env.CC_GOOGLE_ENABLED === "true"
        ) {
          const { passToken, ...card } = m;
          const location = await ctx.runAction(
            internal.rewardGoogle.save,
            card,
          );
          return new Response(null, {
            status: 303,
            headers: { ...headers, Location: location },
          });
        }
      } catch {}
      return new Response(
        "Wallet is temporarily unavailable. Return to your browser card and try again later.",
        { status: 503, headers },
      );
    }),
  });
  const handler = httpAction(async (ctx, r) => {
    const u = new URL(r.url);
    const [, , , resource, id, sub, type, serial] = u.pathname.split("/");
    const token =
      r.headers.get("authorization")?.match(/^ApplePass (.+)$/)?.[1] || "";
    if (resource === "log" && r.method === "POST") return empty(200);
    if (resource === "passes" && id === passType && sub && r.method === "GET") {
      const m = await ctx.runQuery(internal.rewards.passData, {
        code: sub,
        token,
      });
      if (!m) return empty(401);
      return file(await ctx.runAction(internal.rewardPass.sign, m), m.changed);
    }
    if (
      resource !== "devices" ||
      sub !== "registrations" ||
      type !== passType ||
      !/^[-A-Za-z0-9_]{8,256}$/.test(id)
    )
      return empty(404);
    if (!serial && r.method === "GET") {
      const since = Number(u.searchParams.get("passesUpdatedSince")) || 0;
      const result = await ctx.runQuery(internal.rewards.updates, {
        device: id,
        since,
      });
      return result ? Response.json(result, { headers }) : empty(204);
    }
    if (serial && ["POST", "DELETE"].includes(r.method)) {
      const pushToken =
        r.method === "POST"
          ? (await r.json().catch(() => null))?.pushToken
          : undefined;
      if (
        r.method === "POST" &&
        (typeof pushToken !== "string" ||
          !/^([0-9a-f]{2}){16,128}$/i.test(pushToken))
      )
        return empty(400);
      return empty(
        await ctx.runMutation(internal.rewards.register, {
          device: id,
          token,
          code: serial,
          pushToken,
        }),
      );
    }
    return empty(404);
  });
  for (const method of ["POST", "GET", "DELETE"] as const)
    http.route({ pathPrefix: "/wallet/v1/", method, handler });
}

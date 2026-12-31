/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as afterpay from "../afterpay.js";
import type * as appointments from "../appointments.js";
import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as customers from "../customers.js";
import type * as estimateEmails from "../estimateEmails.js";
import type * as estimateLeads from "../estimateLeads.js";
import type * as estimatePhotoMaintenance from "../estimatePhotoMaintenance.js";
import type * as http from "../http.js";
import type * as inventory from "../inventory.js";
import type * as lib_emailQueue from "../lib/emailQueue.js";
import type * as lib_payments from "../lib/payments.js";
import type * as lib_requireAdmin from "../lib/requireAdmin.js";
import type * as lib_rewardArt from "../lib/rewardArt.js";
import type * as lib_rewardCard from "../lib/rewardCard.js";
import type * as notifications from "../notifications.js";
import type * as payments from "../payments.js";
import type * as rewardGoogle from "../rewardGoogle.js";
import type * as rewardHttp from "../rewardHttp.js";
import type * as rewardPass from "../rewardPass.js";
import type * as rewards from "../rewards.js";
import type * as timeClock from "../timeClock.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  afterpay: typeof afterpay;
  appointments: typeof appointments;
  auth: typeof auth;
  crons: typeof crons;
  customers: typeof customers;
  estimateEmails: typeof estimateEmails;
  estimateLeads: typeof estimateLeads;
  estimatePhotoMaintenance: typeof estimatePhotoMaintenance;
  http: typeof http;
  inventory: typeof inventory;
  "lib/emailQueue": typeof lib_emailQueue;
  "lib/payments": typeof lib_payments;
  "lib/requireAdmin": typeof lib_requireAdmin;
  "lib/rewardArt": typeof lib_rewardArt;
  "lib/rewardCard": typeof lib_rewardCard;
  notifications: typeof notifications;
  payments: typeof payments;
  rewardGoogle: typeof rewardGoogle;
  rewardHttp: typeof rewardHttp;
  rewardPass: typeof rewardPass;
  rewards: typeof rewards;
  timeClock: typeof timeClock;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};

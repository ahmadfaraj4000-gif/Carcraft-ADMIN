import { defineSchema, defineTable } from 'convex/server'
import { authTables } from '@convex-dev/auth/server'
import { v } from 'convex/values'

const note = v.object({
  body: v.string(),
  createdAt: v.number(),
  createdBy: v.optional(v.id('users'))
})

const customerQuote = v.object({
  minAmountCents: v.number(),
  maxAmountCents: v.optional(v.number()),
  currency: v.literal('USD'),
  updatedAt: v.number(),
  updatedBy: v.id('users')
})

const photoRef = v.object({
  storageId: v.id('_storage'),
  thumbnailStorageId: v.optional(v.id('_storage')),
  url: v.optional(v.string()),
  name: v.optional(v.string()),
  order: v.optional(v.number())
})

const vehicleInfo = {
  vehicleYear: v.optional(v.string()),
  vehicleMake: v.optional(v.string()),
  vehicleModel: v.optional(v.string()),
  vehicle: v.optional(v.string()),
  vin: v.optional(v.string()),
  mileage: v.optional(v.string())
}

const reminderStatus = v.optional(v.union(v.literal('queued'), v.literal('sending'), v.literal('sent'), v.literal('failed')))

export default defineSchema({
  ...authTables,
  rewardMembers: defineTable({
    customer:v.optional(v.id('customers')), name:v.optional(v.string()),phone:v.optional(v.string()),code:v.string(), access:v.string(), passToken:v.string(),
    paid:v.number(), bonus:v.number(), redeemed:v.number(), changed:v.number()
  }).index('by_customer',['customer']).index('by_code',['code']).index('by_access',['access']).index('by_phone',['phone']),
  rewardLimits: defineTable({bucket:v.string(),start:v.number(),count:v.number()}).index('by_bucket',['bucket']),
  rewardEvents: defineTable({
    reminder7: reminderStatus, reminder10: reminderStatus,
    member:v.id('rewardMembers'), staff:v.id('users'),
    kind:v.union(v.literal('pending'),v.literal('paid'),v.literal('bonus'),v.literal('redeemed'),v.literal('cancelled')),
    referred:v.optional(v.id('customers')), contact:v.optional(v.string()),invoice:v.optional(v.string()), note:v.optional(v.string()),
    confirmedBy:v.optional(v.id('users')), updated:v.number()
  }).index('by_member',['member']).index('by_referred',['referred']).index('by_contact',['contact']).index('by_invoice',['invoice']),
  rewardDevices: defineTable({
    device:v.string(), member:v.id("rewardMembers"), pushToken:v.string(), tag:v.number()
  }).index("by_device",["device","member"]).index("by_member",["member"]),
  paymentRequests: defineTable({
    invoiceNumber: v.string(), invoiceKey: v.string(), amountCents: v.number(), currency: v.literal('USD'),
    note: v.string(), accessToken: v.string(), tokenHash: v.string(),
    status: v.union(v.literal('pending'), v.literal('creating_checkout'), v.literal('checkout_started'), v.literal('processing'), v.literal('paid'), v.literal('declined'), v.literal('cancelled'), v.literal('expired'), v.literal('review')),
    createdBy: v.id('users'), createdAt: v.number(), updatedAt: v.number(), expiresAt: v.number(),
    environment: v.optional(v.string()), merchantId: v.optional(v.string()),
    checkoutAttempts: v.number(), attemptId: v.optional(v.string()), checkoutLockUntil: v.optional(v.number()),
    checkoutToken: v.optional(v.string()), checkoutUrl: v.optional(v.string()), checkoutExpiresAt: v.optional(v.number()),
    captureLockUntil: v.optional(v.number()), captureVersion: v.optional(v.number()), orderId: v.optional(v.string()), paidAt: v.optional(v.number())
  }).index('by_invoice', ['invoiceKey']).index('by_token_hash', ['tokenHash']).index('by_status', ['status']),
  paymentEvents: defineTable({ requestId: v.id('paymentRequests'), type: v.string(), createdAt: v.number() }).index('by_request', ['requestId']),
  paymentConfiguration: defineTable({ key: v.string(), environment: v.string(), merchantId: v.string(), minimumCents: v.number(), maximumCents: v.number(), checkedAt: v.number() }).index('by_key', ['key']),
  adminProfiles: defineTable({
    userId: v.id('users'),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    role: v.union(v.literal('owner'), v.literal('admin'), v.literal('staff')),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_user', ['userId']),
  emailDeliveries: defineTable({
    attachment: v.optional(v.object({ storageId: v.id('_storage'), name: v.string() })),
    leadId: v.id("estimateLeads"),
    kind: v.union(v.literal("thanks"), v.literal("estimate")),
    key: v.string(),
    email: v.string(), name: v.string(), subject: v.string(), htmlContent: v.string(), textContent: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("review"),
    ),
    attempts: v.number(),
    nextAttemptAt: v.number(),
    attemptedAt: v.optional(v.number()),
    sentAt: v.optional(v.number()),
    errorCode: v.optional(v.string()),
    messageId: v.optional(v.string()),
    delivery: v.optional(v.union(v.literal("delivered"), v.literal("bounced"), v.literal("blocked"))),
    deliveryAt: v.optional(v.number()),
    checkedAt: v.optional(v.number()),
  })
    .index("by_key", ["key"])
    .index("by_lead", ["leadId"])
    .index("by_status_next", ["status", "nextAttemptAt"]),
  emailAttempts: defineTable({ at: v.number() }).index("by_at", ["at"]),
  estimateLeads: defineTable({
    name: v.string(),
    phone: v.string(),
    email: v.string(),
    preferredContactMethod: v.string(),
    ...vehicleInfo,
    damageArea: v.string(),
    damageType: v.string(),
    severity: v.string(),
    description: v.string(),
    rentalVehicleInterest: v.optional(v.boolean()),
    towAssistanceInterest: v.optional(v.boolean()),
    status: v.union(
      v.literal('new'),
      v.literal('contacted'),
      v.literal('booked'),
      v.literal('follow_up_needed'),
      v.literal('lost'),
      v.literal('archived')
    ),
    photos: v.array(photoRef),
    notes: v.array(note),
    quote: v.optional(customerQuote),
    archived: v.boolean(),
    submissionKey: v.optional(v.string()),
    submissionState: v.optional(v.union(
      v.literal('pending_upload'),
      v.literal('submitted')
    )),
    notificationStatus: v.optional(v.union(
      v.literal('pending'),
      v.literal('sent'),
      v.literal('failed')
    )),
    notificationAttempts: v.optional(v.number()),
    notificationLastError: v.optional(v.string()),
    notificationSentAt: v.optional(v.number()),
    submittedAt: v.optional(v.number()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index('by_archived', ['archived'])
    .index('by_status', ['status'])
    .index('by_submission_key', ['submissionKey'])
    .index('by_submission_state', ['submissionState'])
    .searchIndex('search_leads', {
    searchField: 'name',
    filterFields: ['status']
  }),
  estimateLeadEvents: defineTable({
    leadId: v.id('estimateLeads'),
    eventType: v.union(
      v.literal('lead_saved'),
      v.literal('photo_attached'),
      v.literal('submitted'),
      v.literal('notification_sent'),
      v.literal('notification_failed'),
      v.literal('archived'),
      v.literal('quote_saved'),
      v.literal('restored')
    ),
    detail: v.optional(v.string()),
    quote: v.optional(customerQuote),
    createdAt: v.number()
  }).index('by_lead', ['leadId']),
  appointments: defineTable({
    leadId: v.optional(v.id('estimateLeads')),
    customerId: v.optional(v.id('customers')),
    name: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    ...vehicleInfo,
    serviceRequested: v.string(),
    rentalVehicleInterest: v.optional(v.boolean()),
    towAssistanceInterest: v.optional(v.boolean()),
    appointmentDate: v.string(),
    appointmentTime: v.string(),
    status: v.union(
      v.literal('new_request'),
      v.literal('confirmed'),
      v.literal('car_in_shop'),
      v.literal('waiting_on_parts'),
      v.literal('completed'),
      v.literal('cancelled')
    ),
    photos: v.array(photoRef),
    notes: v.array(note),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_date', ['appointmentDate']).index('by_status', ['status']),
  customers: defineTable({
    name: v.string(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    ...vehicleInfo,
    source: v.string(),
    notes: v.optional(v.string()),
    leadIds: v.array(v.id('estimateLeads')),
    appointmentIds: v.array(v.id('appointments')),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_phone', ['phone']).index('by_email', ['email']),
  inventoryVehicles: defineTable({
    year: v.string(),
    make: v.string(),
    model: v.string(),
    price: v.optional(v.string()),
    mileage: v.optional(v.string()),
    color: v.optional(v.string()),
    bodyType: v.optional(v.string()),
    transmission: v.optional(v.string()),
    vin: v.optional(v.string()),
    titleStatus: v.string(),
    status: v.union(v.literal('available'), v.literal('sold'), v.literal('coming_soon'), v.literal('archived')),
    description: v.optional(v.string()),
    featured: v.boolean(),
    sortOrder: v.number(),
    photos: v.array(photoRef),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_status', ['status']).index('by_sort', ['sortOrder']),
  inventoryPhotos: defineTable({
    vehicleId: v.id('inventoryVehicles'),
    storageId: v.id('_storage'),
    name: v.optional(v.string()),
    order: v.number(),
    createdAt: v.number()
  }).index('by_vehicle', ['vehicleId']),
  uploadedPhotos: defineTable({
    storageId: v.id('_storage'),
    ownerType: v.union(v.literal('estimateLead'), v.literal('appointment'), v.literal('inventoryVehicle')),
    ownerId: v.optional(v.string()),
    name: v.optional(v.string()),
    url: v.optional(v.string()),
    createdAt: v.number()
  }).index('by_owner', ['ownerType', 'ownerId']),
  timeClockEmployees: defineTable({
    name: v.string(),
    active: v.boolean(),
    enrollmentCodeHash: v.optional(v.string()),
    enrollmentCodeExpiresAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_active', ['active']),
  timeClockLocations: defineTable({
    name: v.string(),
    tagCode: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number()
  }).index('by_tag_code', ['tagCode']),
  timeClockSessions: defineTable({
    employeeId: v.id('timeClockEmployees'),
    tokenHash: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
    lastSeenAt: v.number(),
    expiresAt: v.number()
  }).index('by_token_hash', ['tokenHash']).index('by_employee', ['employeeId']),
  timeClockSettings: defineTable({
    key: v.string(),
    automaticLunchEndEnabled: v.boolean(),
    automaticLunchMinutes: v.number(),
    geofenceEnabled: v.optional(v.boolean()),
    geofenceAddress: v.optional(v.string()),
    geofenceLatitude: v.optional(v.number()),
    geofenceLongitude: v.optional(v.number()),
    geofenceRadiusMeters: v.optional(v.number()),
    geofenceMaxAccuracyMeters: v.optional(v.number()),
    geofencePointAccuracyMeters: v.optional(v.number()),
    geofenceRequiredActions: v.optional(v.array(v.union(
      v.literal('clock_in'),
      v.literal('lunch_start'),
      v.literal('lunch_end'),
      v.literal('clock_out')
    ))),
    lastMissingClockOutReminderDate: v.optional(v.string()),
    updatedAt: v.number(),
    updatedBy: v.optional(v.id('users'))
  }).index('by_key', ['key']),
  timeClockEvents: defineTable({
    employeeId: v.id('timeClockEmployees'),
    eventType: v.union(
      v.literal('clock_in'),
      v.literal('lunch_start'),
      v.literal('lunch_end'),
      v.literal('clock_out')
    ),
    occurredAt: v.number(),
    locationId: v.id('timeClockLocations'),
    sessionId: v.optional(v.id('timeClockSessions')),
    adminUserId: v.optional(v.id('users')),
    source: v.union(v.literal('nfc'), v.literal('admin')),
    note: v.optional(v.string()),
    locationVerified: v.optional(v.boolean()),
    locationDistanceMeters: v.optional(v.number()),
    locationAccuracyMeters: v.optional(v.number()),
    locationCapturedAt: v.optional(v.number()),
    createdAt: v.number()
  })
    .index('by_employee_time', ['employeeId', 'occurredAt'])
    .index('by_time', ['occurredAt']),
  timeClockCorrections: defineTable({
    employeeId: v.id('timeClockEmployees'),
    dayStartAt: v.number(),
    dayEndAt: v.number(),
    previousEvents: v.array(v.object({
      eventId: v.string(),
      eventType: v.union(
        v.literal('clock_in'),
        v.literal('lunch_start'),
        v.literal('lunch_end'),
        v.literal('clock_out')
      ),
      occurredAt: v.number(),
      source: v.union(v.literal('nfc'), v.literal('admin')),
      note: v.optional(v.string())
    })),
    correctedEvents: v.array(v.object({
      eventId: v.string(),
      eventType: v.union(
        v.literal('clock_in'),
        v.literal('lunch_start'),
        v.literal('lunch_end'),
        v.literal('clock_out')
      ),
      occurredAt: v.number(),
      source: v.union(v.literal('nfc'), v.literal('admin')),
      note: v.optional(v.string())
    })),
    reason: v.string(),
    correctedBy: v.id('users'),
    createdAt: v.number()
  })
    .index('by_employee_day', ['employeeId', 'dayStartAt'])
    .index('by_created_at', ['createdAt'])
})

# Car Craft referral rewards

[Customer enrollment](https://admin.carcraftautobodytowing.com/rewards.html) · [Counter sign](https://admin.carcraftautobodytowing.com/Car-Craft-Rewards-Counter.pdf) · [Admin portal](https://admin.carcraftautobodytowing.com/)

## At the counter

1. Open **Rewards → Show join QR**. This public code is the same on the printed 5 × 7 sign. Customers enter their name and phone, then keep their browser card or add it to Apple Wallet or Google Wallet.
2. Use **Scan customer QR** on a member’s card, or search by member ID, name or phone. Confirm the customer’s identity before making a change. The member code identifies the record. It cannot authorize a payout.
3. Select **+ Add referral** and look up the friend, or add a walk-in. The referral stays pending until staff verifies completed service, selects **Confirm paid**, then taps **Yes, paid**. No invoice number is required. Each referred customer counts once.
4. Every third paid referral unlocks $100. Multiple rewards can accumulate. **⋯ → Grant $100 manually** makes a separate exception with a reason. It leaves the referral counter unchanged.
5. Pay the customer separately, then choose **Redeem $100**, enter a reference and select **Record $100 payout**. Check **⋯ → View payout history** before repeating any action.
6. For a lost card, verify the owner in person and select **⋯ → Restore Wallet card** to show the private QR. Keep that code private. Only the public join QR belongs on printed signs.

## Pending referral reminders

Pushover alerts the admin separately for each pending referral 7 days after it was added and again on day 10. **Review referral** opens Rewards filtered by the member ID after sign-in. Open the member and check the referred customer’s name. Choose **Confirm paid → Yes, paid** only for completed, paid service. Leave it pending while awaiting payment. If the referral fell through, choose **Confirm paid → Cancel referral** and confirm cancellation. Paid or cancelled referrals receive no further reminders.

The admin repository contains the React and Convex code. Apple pass type `pass.com.carcraftautobodytowing.rewards` uses team `4S2C7NQYM2`. Renew the certificate before January 30, 2028. Google Wallet uses the dedicated Car Craft Auto merchant and Cloud project `carcraft-auto-wallet-7rje`. The approved issuer is `3388000000023283274`. Renew the dedicated Google signing key before December 31, 2027. Keep signing keys and service account credentials in server environment variables only.

# Repair tracker proposal

Use a separate, private pass per repair. Keep four checkpoints visible. Fill the line between checkpoints as the shop confirms the nine events below. Percentages represent milestones, not elapsed labor hours or a promised completion time.

| Checkpoint | Progress | Notification sent once on confirmation |
| --- | ---: | --- |
| 1 · Checked in | 5% | We’ve received your vehicle. |
| | 15% | We’ve completed the damage assessment. |
| | 25% | Your repair has been authorized. |
| 2 · Parts ready | 40% | The parts needed for your repair have arrived. |
| | 50% | Body work has started. |
| 3 · Refinishing | 65% | Your vehicle is in paint and refinishing. |
| | 80% | We’re putting your vehicle back together. |
| | 95% | Your vehicle has passed final inspection. |
| 4 · Ready for pickup | 100% | Your vehicle is ready for pickup. Please check the shop’s pickup instructions. |

Staff can skip inapplicable events without sending inaccurate messages. For example, a job requiring no parts advances directly to body work. Hold the percentage during delays and show the reason, latest note and revised estimate separately. Use the authorization event for customer approval or insurance approval as appropriate. Require a separate staff release before 100%.

The customer scans a private QR at drop-off. The browser timeline shows notes, approved photos, the latest update time and estimated completion. Wallet shows the current stage and links to the timeline. Record the order, event, timestamp and staff member, deduplicate notifications by order and event, and keep internal notes off the pass. Allow customers to choose notifications. Device settings can suppress Wallet alerts. Archive the tracking pass after pickup without affecting referral rewards.

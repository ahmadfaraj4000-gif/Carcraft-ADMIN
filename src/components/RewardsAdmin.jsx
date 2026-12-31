import RewardConfirmation from "./RewardConfirmation";
import { useEffect, useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { QRCodeSVG } from "qrcode.react";
import { summary } from "../../convex/lib/rewardCard";
import RewardCard from "./RewardCard";
import logo from "../assets/images/branding/rewards-logo.png";
import "./rewards-admin.css";

const joinUrl = "https://admin.carcraftautobodytowing.com/rewards.html";
const label = (c) =>
  [c?.name, c?.phone, c?.vehicle].filter(Boolean).join(" · ");
const matches = (s, q) =>
  s.toLowerCase().includes(q.toLowerCase().trim()) ||
  (q.replace(/\D/g, "").length > 3 &&
    s.replace(/\D/g, "").includes(q.replace(/\D/g, "")));

function Scanner({ onCode }) {
  const video = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let scanner,
      closed = false;
    async function start() {
      try {
        const { default: QrScanner } = await import("qr-scanner");
        if (closed) return;
        scanner = new QrScanner(
          video.current,
          (r) => {
            if (!closed) onCode(r.data.trim().toUpperCase());
          },
          { preferredCamera: "environment", returnDetailedScanResult: true },
        );
        await scanner.start();
        if (closed) scanner.destroy();
      } catch {
        if (!closed)
          setError(
            "Camera unavailable. Allow camera access or search by member ID.",
          );
      }
    }
    start();
    return () => {
      closed = true;
      scanner?.destroy();
    };
  }, []);
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <video ref={video} muted playsInline />
  );
}
function Pending({
  event,
  run,
  busy,
  resolve,
  review,
  customer,
  member,
  close,
}) {
  return (
    <div>
      <RewardConfirmation
        inline
        title="Confirm payment"
        accept="Yes, paid"
        back="Go back"
        busy={busy}
        onBack={close}
        onAccept={() =>
          run(
            () => resolve({ event: event._id, decision: "paid" }),
            "Paid referral credited.",
          )
        }
      >
        Has <strong>{customer}</strong> paid for the completed service? This
        gives <strong>{member.name}</strong> one referral credit.
      </RewardConfirmation>
      <button
        className="secondary rw-cancel-referral"
        disabled={busy}
        onClick={() =>
          review({
            title: "Cancel this referral?",
            copy: (
              <>
                The referral for <strong>{customer}</strong> will be marked
                cancelled. <strong>{member.name}</strong> won’t receive credit.
              </>
            ),
            accept: "Cancel referral",
            back: "Keep referral",
            onAccept: () =>
              run(
                () => resolve({ event: event._id, decision: "cancelled" }),
                "Referral cancelled.",
              ),
          })
        }
      >
        Cancel referral
      </button>
    </div>
  );
}

const icons = {
  close: "M6 6l12 12M18 6 6 18",
  card: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM2 9h20M6 15h5",
  restore: "M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2",
  history: "M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6M9 12h6M9 16h3",
  grant: "M3 8h18v4H3ZM5 12v9h14v-9M12 8v13M12 8C1 8 5-3 12 8c11 0 7-11 0 0Z",
  next: "m9 6 6 6-6 6",
};
function ActionIcon({ name }) {
  return (
    <svg
      aria-hidden="true"
      className="rw-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const titles = {
  more: "More actions",
  card: "Customer card",
  history: "Payout history",
  bonus: "Grant $100 manually",
  redeemed: "Redeem $100",
  add: "Add referral",
  payment: "Confirm paid",
};
function Record({ member, customers, open, run: save, busy }) {
  const details = useQuery(api.rewards.details, { member: member._id });
  const refer = useMutation(api.rewards.refer);
  const resolve = useMutation(api.rewards.resolveReferral);
  const adjust = useMutation(api.rewards.adjust);
  const [confirmation, review] = useState(null);
  const trigger = useRef(null);
  function ask(options) {
    trigger.current = document.activeElement;
    setError("");
    review(options);
  }
  function goBack() {
    review(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  function reviewReferral(customer, args) {
    ask({
      title: "Add this referral?",
      copy: (
        <>
          <strong>{label(customer)}</strong> will be recorded as referred by{" "}
          <strong>{member.name}</strong>. Credit stays pending until payment is
          confirmed.
        </>
      ),
      accept: "Add referral",
      back: "Edit",
      onAccept: () =>
        run(
          () => refer({ member: member._id, ...args }),
          "Referral pending payment.",
        ),
    });
  }
  const [friend, search] = useState("");
  const [action, setAction] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const { balance, step } = summary(member);
  const names = new Map(customers.map((c) => [c._id, c.name]));
  const referrals = details?.history.filter((e) => e.referred) || [];
  const payouts =
    details?.history.filter(
      (e) => e.kind === "redeemed" || e.kind === "bonus",
    ) || [];
  function show(next) {
    review(null);
    setError("");
    search("");
    setAction(next);
  }
  useEffect(() => {
    if (action) {
      dialog.current.showModal();
      dialog.current.querySelector(".rw-heading h2")?.focus();
    } else dialog.current.close();
  }, [action]);
  async function run(fn, success) {
    setError("");
    const failure = await save(fn, success);
    if (failure) {
      goBack();
      setError(failure);
    } else show("");
  }
  function change(e) {
    e.preventDefault();
    const note = new FormData(e.currentTarget).get("note").trim();
    if (!note) return setError("Enter a reason or payout reference.");
    run(
      () =>
        adjust({
          kind: action,
          note,
          member: member._id,
          version: member.changed,
        }),
      action === "bonus" ? "$100 reward granted." : "$100 payout recorded.",
    );
  }
  return (
    <>
      <section className="rw-box rw-record">
        <div className="rw-summary">
          <div>
            <h2>
              {member.name} {member.phone && <span>· {member.phone}</span>}
            </h2>
            <p>
              {step}/3 paid referrals · <strong>{balance} available</strong>
            </p>
          </div>
          <div className="rw-tools">
            <button onClick={() => show("add")}>+ Add referral</button>
            <button
              className="secondary"
              disabled={busy || balance === "$0"}
              onClick={() => show("redeemed")}
            >
              Redeem $100
            </button>
            <button
              className="secondary"
              aria-label="More actions"
              aria-haspopup="dialog"
              onClick={() => show("more")}
            >
              ⋯
            </button>
          </div>
        </div>
        <table aria-label="Referrals">
          <thead>
            <tr>
              <th>Referred customer</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {referrals.map((e) => (
              <tr key={e._id}>
                <td>
                  <b>{names.get(e.referred) || "Removed customer"}</b>
                  <small>
                    {new Date(e.updated).toLocaleDateString()}
                    {e.invoice && " · Invoice " + e.invoice}
                  </small>
                </td>
                <td>
                  <span className={"rw-state " + e.kind}>
                    {
                      {
                        pending: "Pending",
                        paid: "Paid",
                        cancelled: "Cancelled",
                      }[e.kind]
                    }
                  </span>
                </td>
                <td>
                  {e.kind === "pending" ? (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setPending(e);
                        show("payment");
                      }}
                    >
                      Confirm paid
                    </button>
                  ) : e.kind === "paid" ? (
                    <b aria-label="Credited" className="rw-check">
                      ✓
                    </b>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
            {!referrals.length && (
              <tr>
                <td colSpan={3}>
                  {details ? "No referrals yet." : "Loading referrals…"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <dialog
        className="rw-popup"
        ref={dialog}
        aria-label={confirmation?.title || titles[action]}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) confirmation ? goBack() : show("");
        }}
      >
        {action && (
          <div key={action} hidden={!!confirmation}>
            {action !== "payment" && (
              <div className="rw-heading">
                <div>
                  <h2 tabIndex={-1}>{titles[action]}</h2>
                  {action !== "card" && (
                    <p>
                      {member.name} <span>· {member.code}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="rw-dismiss"
                  disabled={busy}
                  aria-label="Close"
                  onClick={() => show("")}
                >
                  <ActionIcon name="close" />
                </button>
              </div>
            )}
            {action === "more" && (
              <div className="rw-more">
                <section aria-label="Wallet">
                  <button className="rw-primary" onClick={() => show("card")}>
                    <ActionIcon name="card" />
                    View customer card
                  </button>
                  <button
                    className="secondary"
                    disabled={!details}
                    onClick={() => {
                      dialog.current.close();
                      show("");
                      open(details.access);
                    }}
                  >
                    <ActionIcon name="restore" />
                    Restore Wallet card
                  </button>
                </section>
                <section aria-label="Rewards and payouts">
                  <h3>Rewards &amp; payouts</h3>
                  <button className="rw-link" onClick={() => show("history")}>
                    <ActionIcon name="history" />
                    View payout history
                    <ActionIcon name="next" />
                  </button>
                  <button className="rw-link" onClick={() => show("bonus")}>
                    <ActionIcon name="grant" />
                    Grant $100 manually
                    <ActionIcon name="next" />
                  </button>
                </section>
              </div>
            )}
            {action === "card" && <RewardCard card={member} />}
            {action === "history" && (
              <>
                {!payouts.length && (
                  <p>
                    {details ? "No payouts or manual grants yet." : "Loading…"}
                  </p>
                )}
                {payouts.map((e) => (
                  <div key={e._id} className="rw-event">
                    <b>
                      {e.kind === "bonus"
                        ? "Manual grant +$100"
                        : "Payout −$100"}
                    </b>{" "}
                    · {new Date(e.updated).toLocaleString()}
                    <p>{e.note}</p>
                  </div>
                ))}
              </>
            )}
            {action === "payment" && (
              <Pending
                close={() => show("")}
                event={pending}
                run={run}
                busy={busy}
                resolve={resolve}
                review={ask}
                member={member}
                customer={names.get(pending.referred) || "Removed customer"}
              />
            )}
            {action === "add" && (
              <>
                <input
                  aria-label="Referred customer name or phone"
                  placeholder="Referred customer name or phone"
                  value={friend}
                  onChange={(e) => search(e.target.value)}
                />
                {friend.trim() &&
                  customers
                    .filter(
                      (c) =>
                        c._id !== member.customer && matches(label(c), friend),
                    )
                    .slice(0, 8)
                    .map((c) => (
                      <button
                        key={c._id}
                        disabled={busy}
                        className="rw-row"
                        onClick={() => reviewReferral(c, { referred: c._id })}
                      >
                        {label(c)} · Add pending
                      </button>
                    ))}
                <details style={{ marginTop: 14 }}>
                  <summary>Add a new walk-in</summary>
                  <form
                    className="rw-actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const newCustomer = Object.fromEntries(
                        new FormData(form),
                      );
                      reviewReferral(newCustomer, { newCustomer });
                    }}
                  >
                    <input
                      required
                      name="name"
                      maxLength={80}
                      placeholder="Full name"
                    />
                    <input
                      type="tel"
                      required
                      name="phone"
                      placeholder="Phone number"
                    />
                    <button disabled={busy}>Add pending referral</button>
                  </form>
                </details>
              </>
            )}
            {(action === "bonus" || action === "redeemed") && (
              <form className="rw-options" onSubmit={change}>
                <p>
                  {action === "bonus"
                    ? "This adds $100 without changing the referral count."
                    : "Pay the customer separately. This records a completed $100 payout."}
                </p>
                <label>
                  {action === "bonus" ? "Reason for grant" : "Payout reference"}
                  <input required name="note" maxLength={200} />
                </label>
                <button disabled={busy}>
                  {action === "bonus" ? "Grant $100" : "Record $100 payout"}
                </button>
              </form>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        {confirmation && (
          <RewardConfirmation
            inline
            {...confirmation}
            busy={busy}
            onBack={goBack}
          >
            {confirmation.copy}
          </RewardConfirmation>
        )}
      </dialog>
    </>
  );
}
export default function RewardsAdmin({ customers, initialCode = "" }) {
  const data = useQuery(api.rewards.list, {});
  const enroll = useMutation(api.rewards.enroll);
  const [query, search] = useState(initialCode);
  const [selected, select] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [modal, open] = useState("");
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  const byId = new Map(customers.map((c) => [c._id, c]));
  const members = (data || []).map((m) => ({
    ...m,
    name: byId.get(m.customer)?.name || m.name || m.code,
    phone: byId.get(m.customer)?.phone || m.phone,
  }));
  useEffect(() => {
    if (selected) window.scrollTo(0, 0);
  }, [selected]);
  const active = members.find((m) => m._id === selected);
  const enrolled = new Set(members.map((m) => m.customer));
  async function run(fn, success) {
    wait(true);
    say("");
    try {
      await fn();
      say(success);
    } catch (e) {
      const failure =
        typeof e.data === "string"
          ? e.data
          : "Unable to save. Please check and try again.";
      if (!active) say(failure);
      return failure;
    } finally {
      wait(false);
    }
  }
  function scanned(code) {
    open("");
    const m = members.find((m) => m.code === code);
    select(m ? m._id : null);
    search(m ? code : "");
    say(
      m
        ? ""
        : "Unrecognized QR. Scan a Car Craft member card or search manually.",
    );
  }
  return (
    <section className="rw">
      {candidate && (
        <RewardConfirmation
          title="Enroll this customer?"
          accept="Enroll customer"
          back="Cancel"
          busy={busy}
          onBack={() => setCandidate(null)}
          onAccept={async () => {
            await run(
              async () => select(await enroll({ customer: candidate._id })),
              "Member enrolled.",
            );
            setCandidate(null);
          }}
        >
          Create a Car Craft Rewards card for{" "}
          <strong>{label(candidate)}</strong>?
        </RewardConfirmation>
      )}
      {!active && (
        <div className="rw-actions">
          <button onClick={() => open("join")}>Show join QR</button>
          <button disabled={!data} onClick={() => open("scan")}>
            Scan customer QR
          </button>
          <a
            href="/Car-Craft-Rewards-Counter.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Print counter sign ↗
          </a>
        </div>
      )}
      <dialog ref={dialog} onCancel={() => open("")} aria-label="Rewards QR">
        <img src={logo} alt="Car Craft Auto" width="140" />
        <h2>
          {modal === "join"
            ? "Scan to join Car Craft Rewards"
            : modal === "scan"
              ? "Scan customer QR"
              : "Restore member card"}
        </h2>
        {modal === "scan" ? (
          <Scanner onCode={scanned} />
        ) : (
          modal && (
            <QRCodeSVG
              size={330}
              level="M"
              marginSize={4}
              value={joinUrl + (modal === "join" ? "" : "#" + modal)}
            />
          )
        )}
        <p>
          {modal === "join"
            ? "Earn $100 for every 3 paid referrals."
            : modal === "scan"
              ? "Point your camera at the member’s card."
              : "Only show this to the verified member."}
        </p>
        <button onClick={() => open("")}>Close</button>
      </dialog>
      {!active && (
        <input
          type="search"
          aria-label="Search rewards"
          placeholder="Search by name, phone or member ID"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            select(null);
            say("");
          }}
        />
      )}
      {message && (
        <p className="rw-msg" role="status">
          {message}
        </p>
      )}
      {active ? (
        <>
          <button
            className="secondary"
            onClick={() => {
              select(null);
              search("");
              say("");
            }}
          >
            ← All members
          </button>
          <Record
            key={active._id}
            {...{ member: active, customers, open, run, busy }}
          />
        </>
      ) : (
        <div className="rw-box">
          <h2>Members · {members.length}</h2>
          {members
            .filter((m) => matches(label(m) + " " + m.code, query))
            .reverse()
            .slice(0, 50)
            .map((m) => (
              <button
                key={m.code}
                className="rw-row"
                onClick={() => {
                  select(m._id);
                  say("");
                }}
              >
                {label(m)} · {m.code}{" "}
                <b>
                  ${100 * (Math.floor(m.paid / 3) + m.bonus - m.redeemed)}{" "}
                  available →
                </b>
              </button>
            ))}
          {query.trim() &&
            data &&
            customers
              .filter((c) => !enrolled.has(c._id) && matches(label(c), query))
              .slice(0, 10)
              .map((c) => (
                <button
                  disabled={busy}
                  className="rw-row"
                  key={c._id}
                  onClick={() => setCandidate(c)}
                >
                  {label(c)} · Enroll customer
                </button>
              ))}
          {!members.length && (
            <p>
              Show the join QR or search for an existing customer to enroll.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

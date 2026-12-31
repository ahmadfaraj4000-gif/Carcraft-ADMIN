import { useEffect, useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { QRCodeSVG } from "qrcode.react";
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
function Pending({ event, run, busy, resolve }) {
  const [invoice, setInvoice] = useState("");
  return (
    <div className="rw-actions">
      <input
        placeholder="Paid invoice number"
        aria-label="Paid invoice number"
        value={invoice}
        onChange={(e) => setInvoice(e.target.value)}
      />
      <button
        disabled={busy || !invoice.trim()}
        onClick={() => {
          if (
            confirm(
              "Confirm service is complete and invoice " +
                invoice +
                " has been paid?",
            )
          )
            run(
              () => resolve({ event: event._id, decision: "paid", invoice }),
              "Paid referral credited.",
            );
        }}
      >
        Confirm paid
      </button>
      <button
        className="secondary"
        disabled={busy}
        onClick={() => {
          if (confirm("Cancel this pending referral?"))
            run(
              () => resolve({ event: event._id, decision: "cancelled" }),
              "Referral cancelled.",
            );
        }}
      >
        Cancel referral
      </button>
    </div>
  );
}
function Record({ member, customers, open, run, busy }) {
  const details = useQuery(api.rewards.details, { member: member._id });
  const refer = useMutation(api.rewards.refer);
  const resolve = useMutation(api.rewards.resolveReferral);
  const adjust = useMutation(api.rewards.adjust);
  const [friend, search] = useState("");
  const [note, setNote] = useState("");
  const available =
    Math.floor(member.paid / 3) + member.bonus - member.redeemed;
  function change(kind) {
    const text =
      kind === "bonus"
        ? "Grant a separate $100 reward to "
        : "Record a $100 payout already made to ";
    if (confirm(text + member.name + " (" + member.code + ")?"))
      run(async () => {
        await adjust({
          kind,
          note,
          member: member._id,
          version: member.changed,
        });
        setNote("");
      }, "Balance updated.");
  }
  return (
    <div className="rw-grid">
      <div className="rw-box">
        <h2>{member.name}</h2>
        <p>{member.phone}</p>
        <RewardCard card={member} />
        <button
          className="secondary"
          disabled={!details}
          onClick={() => open(details.access)}
        >
          Show private card QR
        </button>
        <p>
          Verify the member’s identity first. This private code restores their
          card.
        </p>
      </div>
      <div>
        <section className="rw-box">
          <h2>Record a referral</h2>
          <p>Choose an existing customer or add a new walk-in.</p>
          <input
            placeholder="Referred customer name or phone"
            value={friend}
            onChange={(e) => search(e.target.value)}
          />
          {friend.trim() &&
            customers
              .filter(
                (c) => c._id !== member.customer && matches(label(c), friend),
              )
              .slice(0, 8)
              .map((c) => (
                <button
                  key={c._id}
                  disabled={busy}
                  className="rw-row"
                  onClick={() => {
                    if (
                      confirm(
                        "Record " +
                          c.name +
                          " as referred by " +
                          member.name +
                          "?",
                      )
                    )
                      run(async () => {
                        await refer({ member: member._id, referred: c._id });
                        search("");
                      }, "Referral pending payment.");
                  }}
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
                const newCustomer = Object.fromEntries(new FormData(form));
                if (
                  confirm(
                    "Add " +
                      newCustomer.name +
                      " as a customer referred by " +
                      member.name +
                      "?",
                  )
                )
                  run(async () => {
                    await refer({ member: member._id, newCustomer });
                    form.reset();
                    search("");
                  }, "Referral pending payment.");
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
        </section>
        <section className="rw-box">
          <h2>Manage $100 rewards</h2>
          <p>
            {member.paid} paid referrals · {member.bonus} manual grants ·{" "}
            {member.redeemed} paid out
          </p>
          <input
            maxLength={200}
            placeholder="Reason for grant or payout reference"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="rw-actions">
            <button
              disabled={busy || !note.trim() || !available}
              onClick={() => change("redeemed")}
            >
              Record $100 payout
            </button>
            <button
              className="secondary"
              disabled={busy || !note.trim()}
              onClick={() => change("bonus")}
            >
              Grant $100 manually
            </button>
          </div>
          <p>
            Recording a payout updates the balance. Pay the customer separately.
          </p>
        </section>
        <section className="rw-box">
          <h2>Referral & reward history</h2>
          {details?.history.length === 0 && <p>No activity yet.</p>}
          {details?.history.map((e) => (
            <div className="rw-event" key={e._id}>
              <b>
                {
                  {
                    pending: "Pending",
                    paid: "Paid referral",
                    cancelled: "Cancelled",
                    bonus: "Manual grant +$100",
                    redeemed: "Payout −$100",
                  }[e.kind]
                }
              </b>{" "}
              · {new Date(e.updated).toLocaleString()}
              <p>
                {e.referred
                  ? label(customers.find((c) => c._id === e.referred)) ||
                    "Removed customer"
                  : e.note}{" "}
                {e.invoice && " · Invoice " + e.invoice}
              </p>
              {e.kind === "pending" && (
                <Pending event={e} run={run} busy={busy} resolve={resolve} />
              )}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

export default function RewardsAdmin({ customers }) {
  const data = useQuery(api.rewards.list, {});
  const enroll = useMutation(api.rewards.enroll);
  const [query, search] = useState("");
  const [selected, select] = useState(null);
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
  const active = members.find((m) => m._id === selected);
  const enrolled = new Set(members.map((m) => m.customer));
  async function run(fn, success) {
    wait(true);
    say("");
    try {
      await fn();
      say(success);
    } catch (e) {
      say(
        typeof e.data === "string"
          ? e.data
          : "Unable to save. Please check and try again.",
      );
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
        ? "Member found. Verify identity before granting or paying rewards."
        : "Unrecognized QR. Scan a Car Craft member card or search manually.",
    );
  }
  return (
    <section className="rw">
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
                  onClick={() => {
                    if (confirm("Enroll " + c.name + " in Car Craft Rewards?"))
                      run(
                        async () => select(await enroll({ customer: c._id })),
                        "Member enrolled.",
                      );
                  }}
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

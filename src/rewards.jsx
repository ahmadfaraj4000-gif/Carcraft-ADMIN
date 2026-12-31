import RewardConfirmation from "./components/RewardConfirmation";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { ConvexProvider, ConvexReactClient, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import RewardCard from "./components/RewardCard";
import logo from "./assets/images/branding/rewards-logo.png";
import "./secureTransport";
import "./rewards.css";

globalThis.CarCraftTransport.requireSecurePage();
const url = import.meta.env.VITE_CONVEX_URL;
const site = url.replace(".convex.cloud", ".convex.site");
const key = "cc-rewards";
function Rewards() {
  const [removing, setRemoving] = useState(false);
  const [access, setAccess] = useState(
    () => location.hash.slice(1) || localStorage.getItem(key),
  );
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const card = useQuery(api.rewards.view, access ? { access } : "skip");
  function clear() {
    localStorage.removeItem(key);
    history.replaceState(null, "", location.pathname);
    setAccess(null);
  }
  async function join(e) {
    e.preventDefault();
    setBusy(true);
    fail("");
    try {
      const result = await fetch(site + "/rewards/join", {
        method: "POST",
        body: new URLSearchParams(new FormData(e.currentTarget)),
      });
      const data = await result.json();
      if (!data.access) fail(data.error || "Please try again.");
      else {
        setAccess(data.access);
        localStorage.setItem(key, data.access);
      }
    } catch {
      fail("Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reward-page">
      {!access ? (
        <form className="join" onSubmit={join}>
          <img src={logo} width="150" alt="Car Craft Auto" />
          <p className="kicker">REFERRAL REWARDS</p>
          <h1>Earn $100</h1>
          <p>
            For every 3 friends who complete and pay for service at Car Craft.
          </p>
          <label>
            Full name
            <input required name="name" maxLength={70} autoComplete="name" />
          </label>
          <label>
            Phone number
            <input
              required
              type="tel"
              name="phone"
              maxLength={22}
              autoComplete="tel"
              placeholder="(860) 555-0123"
            />
          </label>
          <button disabled={busy}>
            {busy ? "Creating card…" : "Join Car Craft Rewards"}
          </button>
          {error && <p role="alert">{error}</p>}
          <small>
            We use your details to manage rewards. Your card stays on this
            device. Already joined? Ask staff to restore your card.
          </small>
        </form>
      ) : card === undefined ? (
        "Loading your card…"
      ) : card === null ? (
        <button onClick={clear}>Card unavailable. Return to enrollment</button>
      ) : (
        <>
          <RewardCard card={card} />
          <form
            method="post"
            action={site + "/rewards/save"}
            className="wallet-buttons"
          >
            <input type="hidden" name="access" value={access} />
            {["apple", "google"]
              .filter((p) => card[p])
              .map((p) => (
                <button key={p} name="platform" value={p}>
                  <img
                    src={"/add-to-" + p + "-wallet.svg"}
                    alt={
                      "Add to " +
                      (p === "apple" ? "Apple" : "Google") +
                      " Wallet"
                    }
                  />
                </button>
              ))}
          </form>
          <p>
            Show your member QR to staff. Each referral counts after service is
            complete and paid.
          </p>
          <button className="clear" onClick={() => setRemoving(true)}>
            Remove from this browser
          </button>
          {removing && (
            <RewardConfirmation
              title="Remove this card?"
              accept="Remove card"
              back="Keep card"
              onBack={() => setRemoving(false)}
              onAccept={() => {
                setRemoving(false);
                clear();
              }}
            >
              This removes the saved card from this browser only. Your rewards
              stay on your account. Car Craft staff can restore access.
            </RewardConfirmation>
          )}
        </>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <ConvexProvider client={new ConvexReactClient(url)}>
    <Rewards />
  </ConvexProvider>,
);

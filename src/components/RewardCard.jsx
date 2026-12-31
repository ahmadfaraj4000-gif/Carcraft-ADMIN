import { QRCodeSVG } from "qrcode.react";
import logo from "../assets/images/branding/rewards-logo.png";
import "./reward-card.css";

export default function RewardCard({ card }) {
  const { code, paid, redeemed } = card;
  const balance = (Math.floor(paid / 3) + (card.bonus || 0) - redeemed) * 100;
  const step = paid % 3 || (Math.floor(paid / 3) > redeemed ? 3 : 0);
  return (
    <article className="cc-pass">
      <header>
        <img src={logo} alt="Car Craft Auto" />
        <div>
          REFERRAL
          <br />
          REWARDS
        </div>
      </header>
      <section>
        <strong>$100</strong>
        <p>For every 3 paid referrals</p>
        <div className="cc-steps">
          {[1, 2, 3].map((i) => (
            <span key={i} className={i <= step ? "filled" : ""}>
              {i <= step ? "✓" : i}
            </span>
          ))}
        </div>
        <div className="cc-progress">
          <b>{step} of 3</b>
          <span>{step === 3 ? "Reward earned" : 3 - step + " more to go"}</span>
        </div>
      </section>
      <footer>
        <div>
          <small>AVAILABLE</small>
          <b>${balance}</b>
          <small>MEMBER ID</small>
          <code>{code}</code>
        </div>
        <QRCodeSVG
          value={code}
          size={116}
          marginSize={3}
          level="M"
          title="Show this code to Car Craft staff"
        />
      </footer>
    </article>
  );
}

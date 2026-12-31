import { useEffect, useRef } from "react";
import "./reward-confirmation.css";

export default function RewardConfirmation({
  title,
  children,
  accept,
  back = "Go back",
  onAccept,
  onBack,
  busy = false,
  inline = false,
}) {
  const dialog = useRef(null);
  const heading = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    heading.current.focus();
    return () => node?.close();
  }, []);
  const content = (
    <section className="reward-review">
      <span>Car Craft Rewards</span>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <div className="review-copy">{children}</div>
      <div className="review-controls">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onBack}
        >
          {back}
        </button>
        <button type="button" disabled={busy} onClick={onAccept}>
          {busy ? "Saving…" : accept}
        </button>
      </div>
    </section>
  );
  if (inline) return content;
  return (
    <dialog
      ref={dialog}
      className="reward-question"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onBack();
      }}
    >
      {content}
    </dialog>
  );
}

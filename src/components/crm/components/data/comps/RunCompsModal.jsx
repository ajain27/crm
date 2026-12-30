import { useEffect, useRef, useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import Modal from "../../../../modal/Modal";
import YweSpinner from "../../../../loader/YweSpinner";
import { StreetViewButton } from "../../../../elements/StreetView";
import { compDetailsText, formatCompsNote, pricePerSqft } from "./compsNote";
import {
  cancelMuseAnalysis,
  requestMuseComps,
  subscribeMuseComps,
} from "../../../../../firebase/museAnalysisStore";
import MuseCheckIn from "../../../../museAnalysis/MuseCheckIn";
import MuseStopwatch from "../../../../museAnalysis/MuseStopwatch";
import { duration } from "../../../../onMarketDeals/marketDeals";
import { ago } from "../../../../museAnalysis/ago";
import ModalActions, { ActionButton } from "../../../../elements/ModalActions";

const money = (n) =>
  typeof n === "number" && Number.isFinite(n)
    ? `$${Math.round(n).toLocaleString("en-US")}`
    : "—";
const num = (n) =>
  typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—";

// A finished answer nobody has saved yet is shown again, instead of asking
// Muse anew, for this long.
const REUSE_MS = 24 * 60 * 60 * 1000;

// The facts Find Comps lets the user correct.
const CORRECTABLE = [
  "propertyType",
  "beds",
  "baths",
  "sqft",
  "lotSqft",
  "yearBuilt",
];

// Whether opening the window picks up `request` (the address's latest)
// instead of sending a new one: Muse is still on it, or its answer landed
// while the window was closed.
function canResume(request, savedRequestId, facts, matchFacts) {
  if (!request) return false;
  // Asked before the property type was changed, e.g. to Land.
  const compared = matchFacts ? CORRECTABLE : ["propertyType"];
  if (
    compared.some(
      (key) =>
        String(request.property?.[key] ?? "") !== String(facts?.[key] ?? ""),
    )
  ) {
    return false;
  }
  if (["pending", "in-progress"].includes(request.status)) return true;
  return (
    request.status === "done" &&
    Boolean(request.comps) &&
    request.id !== savedRequestId &&
    Date.now() - Date.parse(request.completedAt || 0) < REUSE_MS
  );
}

// Asks Muse for `address`'s comps as soon as it opens (or picks up the
// request already waiting), shows the answer when it lands, and hands the
// formatted note (and the result itself) to `onSaveNote`, which puts it in
// the deal's notes in place of any earlier comps note. Muse takes minutes,
// so the window can be closed meanwhile.
// `onApply` fills the deal's ARV and Sq Ft from the result (optional). Leads pass their
// own wording, since their note and ARV only stick after Save Changes.
// `lotSize` (as typed: sq ft or acres) is the property's own, used over
// what the sites say; `facts` is anything else known about it, for Muse.
// `savedRequestId` is the Muse request the saved comps came from.
// `manualSave`: nothing is saved until the user picks Save comps or Use ARV;
// `onSaveNote` then gets a third argument, { useArv }.
// `matchFacts`: only pick up a request made with these very facts (for ones
// the user corrected).
export default function RunCompsModal({
  address,
  lotSize,
  facts,
  savedRequestId,
  matchFacts = false,
  manualSave = false,
  onSaveNote,
  onApply,
  onClose,
  noteSavedLabel = "Saved to the deal's notes",
  applyLabel = "Use ARV & Sq Ft",
}) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [applied, setApplied] = useState(false);
  const [request, setRequest] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  // Set once Muse's request no longer matters here: its answer is showing,
  // or it's being cancelled.
  const settled = useRef(false);
  // An earlier request, whose status isn't the answer to the new one.
  const skipId = useRef(null);
  // The address's latest request.
  const latestRef = useRef(null);
  // The answer can land minutes later: save with the current notes.
  const saveNote = useRef(onSaveNote);
  useEffect(() => {
    saveNote.current = onSaveNote;
  });

  async function finish(data) {
    setResult(data);
    if (manualSave) return;
    try {
      await saveNote.current(formatCompsNote(data), data);
      setNoteSaved(true);
    } catch {
      setError("Comps ran, but the note couldn't be saved.");
    }
  }

  // Save comps, or Use ARV, which saves them too (`manualSave`).
  async function saveChosen(useArv) {
    setSaving(true);
    setError("");
    try {
      await saveNote.current(formatCompsNote(result), result, { useArv });
      setNoteSaved(true);
      if (useArv) setApplied(true);
    } catch (err) {
      console.error("Couldn't save the comps", err);
      setError("Couldn't save the comps. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function askMuse() {
    setError("");
    setRequest(null);
    try {
      await requestMuseComps(address, { ...facts, lotSize });
    } catch (err) {
      console.error("Couldn't ask Muse for comps", err);
      setError("Couldn't send the request to Muse.");
    }
  }

  async function cancel() {
    settled.current = true;
    setCancelling(true);
    try {
      await cancelMuseAnalysis(request.id);
      onClose();
    } catch (err) {
      console.error("Couldn't cancel the comps request", err);
      settled.current = false;
      setCancelling(false);
      setError("Couldn't cancel the request. Try again.");
    }
  }

  // Shows where Muse is with `latest`, and its comps once they're in.
  function follow(latest) {
    if (!latest || latest.id === skipId.current) return;
    setRequest(latest);
    if (latest.status === "done" && latest.comps) {
      settled.current = true;
      setError("");
      finish({ ...latest.comps, museRequestId: latest.id });
    } else if (latest.status === "failed" || latest.status === "done") {
      setError(latest.error || "Muse couldn't find comps.");
    } else if (latest.status === "cancelled") {
      setError("The request was cancelled.");
    }
  }

  // Picks up the address's latest request when it's still good, else sends
  // a new one.
  function resumeOrAsk() {
    settled.current = false;
    setError("");
    if (canResume(latestRef.current, savedRequestId, facts, matchFacts)) {
      follow(latestRef.current);
    } else {
      skipId.current = latestRef.current?.id ?? null;
      askMuse();
    }
  }

  useEffect(() => {
    // Asks by itself on the first answer only.
    let first = true;
    return subscribeMuseComps(address, (latest, _done, err) => {
      const opening = first;
      first = false;
      if (!err) latestRef.current = latest;
      if (settled.current) return;
      if (err) {
        // Can't tell whether Muse was already asked, so don't ask again.
        setError("Couldn't load the comps request.");
      } else if (opening) resumeOrAsk();
      else follow(latest);
    });
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loading = !result && !error;
  const waiting = ["pending", "in-progress"].includes(request?.status);
  const p = result?.property || {};
  // How long Muse took, from asking to its answer.
  const took =
    Date.parse(request?.completedAt || "") -
    Date.parse(request?.requestedAt || "");

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Comps — ${address}`}
      className="run-comps-modal"
      style={{
        width: "min(860px, 96vw)",
        maxWidth: "min(860px, 96vw)",
        height: loading || !result ? "auto" : undefined,
      }}
      actions={
        <ModalActions
          start={
            noteSaved && (
              <span className="run-comps-saved">
                <Check size={14} /> {noteSavedLabel}
              </span>
            )
          }
          end={
            <>
              {!result && waiting && (
                <ActionButton
                  label="Cancel request"
                  tone="danger"
                  busy={cancelling}
                  disabled={cancelling}
                  onClick={cancel}
                />
              )}
              {!result && error && !waiting && (
                <ActionButton label="Ask Muse again" onClick={resumeOrAsk} />
              )}
              {manualSave && result && (
                <>
                  <ActionButton
                    label={noteSaved ? "Saved" : "Save comps"}
                    disabled={saving || noteSaved}
                    onClick={() => saveChosen(false)}
                  />
                  {result.arvEstimate > 0 && (
                    <ActionButton
                      label={
                        applied
                          ? "In use"
                          : result.lot
                            ? "Use lot value"
                            : "Use ARV"
                      }
                      disabled={saving || applied}
                      onClick={() => saveChosen(true)}
                      title="Saves the comps and fills this value in Analyze"
                    />
                  )}
                </>
              )}
              {onApply && result && (result.arvEstimate || p.sqft) && (
                <ActionButton
                  label={
                    applied
                      ? "Filled in — Save Changes to keep"
                      : result.lot
                        ? "Use lot value"
                        : applyLabel
                  }
                  disabled={applied}
                  onClick={() => {
                    onApply({
                      arv: result.arvEstimate,
                      squareFootage: p.sqft,
                      lotSqft: p.lotSqft,
                      isLot: Boolean(result.lot),
                    });
                    setApplied(true);
                  }}
                />
              )}
              <ActionButton label="Close" tone="primary" onClick={onClose} />
            </>
          }
        />
      }
    >
      <div className="run-comps-body">
        {loading && (
          <div className="run-comps-loading">
            <YweSpinner
              label={
                request?.status === "in-progress"
                  ? "Muse is finding comps… You can close this window; click Run comps again later to see them."
                  : waiting
                    ? "Waiting for Muse to pick this up. Muse checks every few minutes. You can close this window; click Run comps again later to see the comps."
                    : "Asking Muse for comps…"
              }
            />
          </div>
        )}
        {loading && waiting && <MuseStopwatch since={request.requestedAt} />}
        {loading && request?.status === "pending" && <MuseCheckIn />}
        {loading && waiting && request.refused?.error && (
          <p className="run-comps-error">
            Muse answered {ago(request.refused.at)}, but the answer was sent
            back to fix: {request.refused.error}
          </p>
        )}

        {error && <p className="run-comps-error">{error}</p>}

        {result && (
          <>
            <div className="run-comps-estimates">
              <div>
                <span>
                  {result.lot
                    ? `Lot value (${Math.round(result.lot.share * 100)}% of new builds)`
                    : "ARV estimate"}
                </span>
                <strong>{money(result.arvEstimate)}</strong>
              </div>
              {result.lot && (
                <div>
                  <span>
                    New builds, average of {result.lot.newBuildCount} sold
                  </span>
                  <strong>{money(result.lot.newBuildAverage)}</strong>
                </div>
              )}
              {result.valueEstimates?.average != null && (
                <div>
                  <span>Zestimate · Redfin Estimate</span>
                  <strong>
                    {money(result.valueEstimates.zestimate)} ·{" "}
                    {money(result.valueEstimates.redfinEstimate)}
                  </strong>
                </div>
              )}
              <div>
                <span>Rent estimate</span>
                <strong>{money(result.rentEstimate)}/mo</strong>
              </div>
              <div>
                <span>Property</span>
                <strong>
                  {num(p.beds)} bd · {num(p.baths)} ba · {num(p.sqft)} sq ft
                  {p.lotSqft ? ` · lot ${num(p.lotSqft)} sq ft` : ""}
                </strong>
              </div>
              <div>
                <span>Built · Annual tax</span>
                <strong>
                  {p.yearBuilt ?? "—"} · {money(p.annualTax)}
                </strong>
              </div>
            </div>

            {result.summary && (
              <p className="run-comps-summary">{result.summary}</p>
            )}

            <h3 className="run-comps-heading">
              {result.topComps.length === 0
                ? "No comps"
                : `Top ${result.topComps.length} comp${result.topComps.length === 1 ? "" : "s"}`}
              {result.topComps.length > 0 && (
                <span className="run-comps-method">
                  {" · found by Muse"}
                  {took > 0 && ` in ${duration(took)}`}
                </span>
              )}
            </h3>
            {result.topComps.length === 0 ? (
              <p className="run-comps-muted">Muse found no comps.</p>
            ) : (
              <ol className="run-comps-list">
                {result.topComps.map((comp, i) => {
                  const ppsf = pricePerSqft(comp);
                  return (
                    <li key={`${comp.address}-${i}`} className="run-comps-comp">
                      <div className="run-comps-comp-head">
                        <strong>{comp.address}</strong>
                        <span>{money(comp.price)}</span>
                      </div>
                      <div className="run-comps-muted">
                        {compDetailsText(comp)}
                        {ppsf ? ` · ${money(ppsf)}/sq ft` : ""}
                      </div>
                      {comp.reason && (
                        <div className="run-comps-reason">{comp.reason}</div>
                      )}
                      <div className="run-comps-links">
                        {comp.url && (
                          <a
                            href={comp.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="leads-mls-link"
                          >
                            <ExternalLink size={12} />
                            View on {comp.source || "the listing site"}
                          </a>
                        )}
                        <StreetViewButton
                          address={comp.address}
                          location={
                            comp.lat != null && comp.lng != null
                              ? { lat: comp.lat, lng: comp.lng }
                              : undefined
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

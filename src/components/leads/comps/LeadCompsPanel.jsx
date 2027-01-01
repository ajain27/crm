import TableRow from "../../elements/TableRow";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Home } from "lucide-react";
import { StreetViewButton } from "../../elements/StreetView";
import CompsMap from "./CompsMap";
import { medianPricePerSqft } from "./leadComps";
import {
  copyComps,
  isListing,
  money,
  num,
  parseMoney,
  shortDate,
} from "./compsCopy";
import "./LeadComps.css";
import ResizableTable from "../../elements/ResizableTable";
import { LEADS_TEXT } from "../../../constants/strings";

// "123 Main St, Dallas, TX 75201" → ["123 Main St", "Dallas, TX 75201"]
function addressLines(address) {
  const [street, ...rest] = String(address || "")
    .replace(/, USA$/, "")
    .split(",");
  return [street.trim(), rest.join(",").trim()];
}

function Stat({ label, value, suffix, note }) {
  return (
    <div className="lcp-stat">
      <span>{label}</span>
      <strong>
        {value}
        {suffix && value !== "—" && <small>{suffix}</small>}
      </strong>
      {note && <small className="lcp-stat-note">{note}</small>}
    </div>
  );
}

// An estimate's site name, linked to the page it was read from.
function EstimateLink({ url, name }) {
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {name}
    </a>
  ) : (
    name
  );
}

function location(home) {
  return home.lat != null && home.lng != null
    ? { lat: home.lat, lng: home.lng }
    : undefined;
}

// A comp's condition as the comps review judged it; "unknown" shows none.
const CONDITION_LABELS = { renovated: "Renovated", "as-is": "As-is" };

function PropertyCell({ home, isSubject }) {
  const [street, rest] = addressLines(home.address);
  return (
    <td>
      <div className="lcp-property">
        <span className={`lcp-thumb ${isSubject ? "is-subject" : ""}`}>
          <Home size={14} />
        </span>
        <span className="lcp-address">
          <span className="lcp-street">
            {street}
            {isSubject && (
              <span className="lcp-subject-badge">{LEADS_TEXT.subject}</span>
            )}
            {CONDITION_LABELS[home.condition] && (
              <span
                className={`lcp-condition lcp-condition--${home.condition}`}
                title={home.reason || undefined}
              >
                {CONDITION_LABELS[home.condition]}
              </span>
            )}
          </span>
          <span className="lcp-city">
            {rest}
            {home.url && (
              <a
                href={home.url}
                target="_blank"
                rel="noopener noreferrer"
                className="lcp-icon-link"
                title={LEADS_TEXT.viewListing}
                aria-label={LEADS_TEXT.viewListingFor(street)}
                onClick={(e) => e.stopPropagation()}
              >
                <ExternalLink size={12} />
              </a>
            )}
            <StreetViewButton
              address={home.address}
              location={location(home)}
              compact
            />
          </span>
        </span>
      </div>
    </td>
  );
}

// Copies every comp at once as plain text that pastes the same anywhere;
// a check shows for a moment once it has.
function CopyCompsButton({ comps, lead }) {
  const [state, setState] = useState(null); // null | "copied" | "failed"
  useEffect(() => {
    if (!state) return undefined;
    const timer = setTimeout(() => setState(null), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function handleClick() {
    try {
      await copyComps(comps, lead);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" className="lcp-copy-btn" onClick={handleClick}>
      {state === "copied" ? <Check size={13} /> : <Copy size={13} />}
      {state === "copied"
        ? LEADS_TEXT.copied
        : state === "failed"
          ? LEADS_TEXT.couldntCopy
          : LEADS_TEXT.copyComps}
    </button>
  );
}

// The lead's comps, laid out like a valuation report: headline figures,
// then the comps table beside a map of them. Clicking a row highlights
// its pin and clicking a pin highlights its row.
export default function LeadCompsPanel({ comps, lead }) {
  const [selectedKey, setSelectedKey] = useState(null);
  const rowRefs = useRef(new Map());

  useEffect(() => {
    rowRefs.current
      .get(selectedKey)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedKey]);

  const ppsf = medianPricePerSqft(comps.comps);
  const subject = { ...comps.subject, key: "subject", kind: "subject" };
  const rows = comps.comps.map((c, i) => ({
    ...c,
    key: `comp-${i}`,
    kind: "comp",
  }));
  const points = [subject, ...rows].filter((p) => p.address);

  function select(key) {
    setSelectedKey((current) => (current === key ? null : key));
  }

  return (
    <div className="lcp">
      <div className="lcp-stats">
        <Stat
          label={comps.lot ? LEADS_TEXT.lotValue : LEADS_TEXT.afterRepairValue}
          value={money(
            comps.lot ? comps.arv : (parseMoney(lead.arv) ?? comps.arv),
          )}
          note={
            comps.lot ? (
              LEADS_TEXT.ofTheNewBuildAverage(
                Math.round(comps.lot.share * 100),
                money(comps.lot.newBuildAverage),
              )
            ) : comps.estimates?.average != null ? (
              <>
                <EstimateLink
                  url={comps.listingUrls?.zillow}
                  name="Zestimate"
                />{" "}
                {money(comps.estimates.zestimate)} ·{" "}
                <EstimateLink url={comps.listingUrls?.redfin} name="Redfin" />{" "}
                {money(comps.estimates.redfinEstimate)}
              </>
            ) : null
          }
        />
        <Stat label={LEADS_TEXT.medianPriceSqFt} value={money(ppsf)} />
        <Stat
          label={LEADS_TEXT.rentEstimate}
          value={money(comps.rent)}
          suffix="/mo"
        />
      </div>

      <div className="lcp-main">
        <div className="lcp-table-wrap">
          <ResizableTable resizeKey="lead-comps" className="lcp-table">
            <thead>
              <TableRow>
                <th>{LEADS_TEXT.property}</th>
                <th>{LEADS_TEXT.dist}</th>
                <th>{LEADS_TEXT.bd}</th>
                <th>{LEADS_TEXT.ba}</th>
                <th>{LEADS_TEXT.sqFt}</th>
                <th>{LEADS_TEXT.lot}</th>
                <th>{LEADS_TEXT.built}</th>
                <th>{LEADS_TEXT.sqFt2}</th>
                <th className="lcp-right">
                  {rows.some(isListing)
                    ? LEADS_TEXT.price
                    : LEADS_TEXT.lastSale}
                </th>
              </TableRow>
            </thead>
            <tbody>
              {[subject, ...rows].map((home) => {
                const isSubject = home.kind === "subject";
                const perSqft =
                  home.price > 0 && home.sqft > 0
                    ? home.price / home.sqft
                    : null;
                return (
                  <TableRow
                    key={home.key}
                    ref={(el) => {
                      if (el) rowRefs.current.set(home.key, el);
                      else rowRefs.current.delete(home.key);
                    }}
                    className={[
                      isSubject ? "is-subject" : "",
                      selectedKey === home.key ? "is-selected" : "",
                    ].join(" ")}
                    onClick={() => select(home.key)}
                    aria-selected={selectedKey === home.key}
                  >
                    <PropertyCell home={home} isSubject={isSubject} />
                    <td>
                      {isSubject
                        ? "—"
                        : home.distance != null
                          ? LEADS_TEXT.mi(home.distance)
                          : "—"}
                    </td>
                    <td>{num(home.beds)}</td>
                    <td>{num(home.baths)}</td>
                    <td>{num(home.sqft)}</td>
                    <td>{num(home.lotSqft)}</td>
                    <td>{home.yearBuilt ?? "—"}</td>
                    <td>{money(perSqft)}</td>
                    <td className="lcp-right">
                      {isSubject ? (
                        <span className="lcp-muted">—</span>
                      ) : (
                        <>
                          <strong>{money(home.price)}</strong>
                          {isListing(home) && (
                            <span className="lcp-muted lcp-sold">
                              {home.status === "pending"
                                ? LEADS_TEXT.pending
                                : LEADS_TEXT.forSale}
                              {home.statusDate &&
                                LEADS_TEXT.since(shortDate(home.statusDate))}
                            </span>
                          )}
                          {home.soldDate && (
                            <span className="lcp-muted lcp-sold">
                              {LEADS_TEXT.soldOn} {shortDate(home.soldDate)}
                            </span>
                          )}
                        </>
                      )}
                      {home.differs && (
                        <span
                          className="lcp-differs"
                          title={LEADS_TEXT.outsideTheCompRules(home.differs)}
                        >
                          {home.differs}
                        </span>
                      )}
                    </td>
                  </TableRow>
                );
              })}
            </tbody>
          </ResizableTable>
          {rows.length === 0 && (
            <p className="lcp-muted lcp-empty">
              {LEADS_TEXT.noHomesSoldNearby}
            </p>
          )}
          <div className="lcp-footer">
            <p className="lcp-muted lcp-footnote">
              {comps.date ? LEADS_TEXT.compsRun(comps.date) : ""}
            </p>
            <CopyCompsButton comps={comps} lead={lead} />
          </div>
        </div>

        <CompsMap points={points} selectedKey={selectedKey} onSelect={select} />
      </div>
    </div>
  );
}

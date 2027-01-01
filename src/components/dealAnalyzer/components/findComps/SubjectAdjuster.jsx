import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

const fmt = (n) => (n != null ? `$${Math.round(n).toLocaleString()}` : "—");

const SITE_LABELS = {
  zillow: "Zillow",
  redfin: "Redfin",
  realtor: "Realtor.com",
};
const PROPERTY_TYPES = [
  "Single Family",
  "Condo",
  "Townhouse",
  "Multi-Family",
  "Land",
];

// Editable facts: the displayed subject's key, the per-site key, label.
const FIELDS = [
  {
    key: "bedrooms",
    source: "beds",
    label: DEAL_ANALYZER_TEXT.beds,
    step: "1",
  },
  {
    key: "bathrooms",
    source: "baths",
    label: DEAL_ANALYZER_TEXT.baths,
    step: "0.5",
  },
  {
    key: "squareFootage",
    source: "sqft",
    label: DEAL_ANALYZER_TEXT.sqFt,
    step: "1",
  },
  {
    key: "lotSqft",
    source: "lotSqft",
    label: DEAL_ANALYZER_TEXT.lotSqFt,
    step: "1",
  },
  {
    key: "yearBuilt",
    source: "yearBuilt",
    label: DEAL_ANALYZER_TEXT.yearBuilt,
    step: "1",
  },
];

function toForm(subject) {
  return {
    propertyType: subject?.propertyType || "",
    ...Object.fromEntries(
      FIELDS.map(({ key }) => [
        key,
        subject?.[key] != null ? String(subject[key]) : "",
      ]),
    ),
  };
}

// "Zillow 4 · Redfin 2.5 · Realtor.com 2.5", and whether the sites disagree.
function siteValues(sources, field, format = (v) => v) {
  const entries = Object.entries(sources || {})
    .filter(([, values]) => values?.[field] != null)
    .map(([site, values]) => [SITE_LABELS[site] || site, values[field]]);
  const distinct = new Set(entries.map(([, v]) => String(v).toLowerCase()));
  return {
    text: entries.map(([site, v]) => `${site} ${format(v)}`).join(" · "),
    conflict: distinct.size > 1,
  };
}

// The subject property's facts as editable fields, with what each site
// said underneath when known. Fixing the facts and re-running asks Muse
// for comps again with the corrected values.
export default function SubjectAdjuster({ subject, sources, onRerun }) {
  const [form, setForm] = useState(() => toForm(subject));

  // A new result (search or re-run) resets the fields to its values.
  useEffect(() => {
    setForm(toForm(subject));
  }, [subject]);

  const changed = JSON.stringify(form) !== JSON.stringify(toForm(subject));
  const anyConflict =
    FIELDS.some(({ source }) => siteValues(sources, source).conflict) ||
    siteValues(sources, "propertyType").conflict;

  function handleSubmit(e) {
    e.preventDefault();
    if (!changed) return;
    const number = (v) => (v === "" ? null : Number(v));
    onRerun({
      propertyType: form.propertyType || null,
      beds: number(form.bedrooms),
      baths: number(form.bathrooms),
      sqft: number(form.squareFootage),
      lotSqft: number(form.lotSqft),
      yearBuilt: number(form.yearBuilt),
    });
  }

  const typeSites = siteValues(sources, "propertyType");
  // The county's type, which the comps go by when a page shows it.
  const publicRecordsType = Object.values(sources || {}).find(
    (values) => values?.publicRecordsType,
  )?.publicRecordsType;
  const typeOptions = [
    ...new Set([form.propertyType, ...PROPERTY_TYPES].filter(Boolean)),
  ];

  return (
    <form className="find-comps-subject" onSubmit={handleSubmit}>
      <span className="find-comps-section-label">
        {DEAL_ANALYZER_TEXT.subjectProperty}
      </span>
      <p className="find-comps-adjust-hint">
        {anyConflict ? DEAL_ANALYZER_TEXT.zillowRedfinAndRealtorComDont : ""}
        {DEAL_ANALYZER_TEXT.checkTheBedsBathsSizeLot}
      </p>
      <div className="find-comps-subject-grid">
        {FIELDS.map(({ key, source, label, step }) => {
          const sites = siteValues(sources, source, (v) =>
            source === "sqft" || source === "lotSqft"
              ? Number(v).toLocaleString()
              : v,
          );
          return (
            <label
              key={key}
              className={`find-comps-adjust-field${sites.conflict ? " find-comps-adjust-field--conflict" : ""}`}
            >
              <span>{label}</span>
              <input
                type="number"
                min="0"
                step={step}
                value={form[key]}
                onChange={(e) =>
                  setForm((p) => ({ ...p, [key]: e.target.value }))
                }
                aria-label={label}
              />
              {sites.text && <small>{sites.text}</small>}
            </label>
          );
        })}
        <label
          className={`find-comps-adjust-field${typeSites.conflict ? " find-comps-adjust-field--conflict" : ""}`}
        >
          <span>{DEAL_ANALYZER_TEXT.type}</span>
          <select
            value={form.propertyType}
            onChange={(e) =>
              setForm((p) => ({ ...p, propertyType: e.target.value }))
            }
            aria-label={DEAL_ANALYZER_TEXT.propertyType}
          >
            <option value="">{DEAL_ANALYZER_TEXT.any}</option>
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          {typeSites.text && <small>{typeSites.text}</small>}
          {publicRecordsType && (
            <small>
              {DEAL_ANALYZER_TEXT.publicRecords} {publicRecordsType}
            </small>
          )}
        </label>
        {subject?.annualTax != null && (
          <div className="find-comps-adjust-field">
            <span>{DEAL_ANALYZER_TEXT.annualTax}</span>
            <strong>{fmt(subject.annualTax)}</strong>
          </div>
        )}
      </div>
      <div className="find-comps-adjust-actions">
        <button
          type="submit"
          className="secondary-btn find-comps-rerun-btn"
          disabled={!changed}
        >
          <RefreshCw size={14} />
          {DEAL_ANALYZER_TEXT.reRunCompsWithTheseValues}
        </button>
        {changed && (
          <button
            type="button"
            className="find-comps-adjust-reset"
            onClick={() => setForm(toForm(subject))}
          >
            {DEAL_ANALYZER_TEXT.undoChanges}
          </button>
        )}
      </div>
    </form>
  );
}

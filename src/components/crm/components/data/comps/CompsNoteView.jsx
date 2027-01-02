import { Fragment } from "react";
import { ExternalLink } from "lucide-react";
import { StreetViewButton } from "../../../../elements/StreetView";
import { parseMoney } from "../../../../leads/comps/compsCopy";
import { withoutArv } from "../../../../../utils/arvText";
import { splitCompsNotes } from "./compsNote";
import { CALL_LINE, splitQaTable } from "./notesTable";
import { CRM_TEXT } from "../../../../../constants/strings";

const SOURCE_LABELS = {
  zillow: "Zillow",
  redfin: "Redfin",
  realtor: "Realtor.com",
};

function sourceLabel(url) {
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  const key = Object.keys(SOURCE_LABELS).find((k) => host.includes(k));
  return key ? SOURCE_LABELS[key] : host || "Listing";
}

// Links sit inside clickable rows — keep their clicks from opening the row.
function NoteLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="leads-mls-link"
      onClick={(e) => e.stopPropagation()}
    >
      <ExternalLink size={12} />
      {children}
    </a>
  );
}

// `arv`: the property's own, shown in place of the one the comps came to.
function CompsNote({ comps, arv }) {
  const other = arv && arv !== parseMoney(comps.arv);
  const summary = other ? withoutArv(comps.summary) : comps.summary;
  return (
    <div className="comps-note">
      <div className="run-comps-estimates">
        <div>
          <span>{other ? CRM_TEXT.arv : CRM_TEXT.arvEstimate}</span>
          <strong>
            {other ? `$${arv.toLocaleString("en-US")}` : comps.arv}
          </strong>
        </div>
        {comps.estimates && (
          <div>
            <span>{CRM_TEXT.zestimateRedfinAverage}</span>
            <strong>{comps.estimates}</strong>
          </div>
        )}
        <div>
          <span>{CRM_TEXT.rentEstimate}</span>
          <strong>
            {comps.rent}
            {CRM_TEXT.mo}
          </strong>
        </div>
        {comps.property && (
          <div>
            <span>{CRM_TEXT.property}</span>
            <strong>{comps.property}</strong>
          </div>
        )}
      </div>

      {summary && <p className="run-comps-summary">{summary}</p>}

      <h3 className="run-comps-heading">
        {comps.comps.length === 0
          ? CRM_TEXT.noComps
          : CRM_TEXT.topComp(
              comps.comps.length,
              comps.comps.length === 1 ? "" : "s",
            )}
        <span className="run-comps-method">
          {" "}
          {CRM_TEXT.run} {comps.date}
        </span>
      </h3>
      {(comps.rules || comps.stats) && (
        <p className="run-comps-muted run-comps-rules">
          {comps.rules && (
            <>
              <strong>{CRM_TEXT.rules}</strong> {comps.rules}
              <br />
            </>
          )}
          {comps.stats}
        </p>
      )}

      {comps.comps.length > 0 && (
        <ol className="run-comps-list">
          {comps.comps.map((comp, i) => (
            <li key={`${comp.address}-${i}`} className="run-comps-comp">
              <div className="run-comps-comp-head">
                <strong>{comp.address}</strong>
                <span>{comp.price}</span>
              </div>
              <div className="run-comps-muted">
                {comp.details}
                {comp.ppsf ? CRM_TEXT.sqFt(comp.ppsf) : ""}
              </div>
              <div className="run-comps-links">
                {comp.url && (
                  <NoteLink href={comp.url}>
                    {CRM_TEXT.viewOn} {sourceLabel(comp.url)}
                  </NoteLink>
                )}
                <StreetViewButton address={comp.address} />
              </div>
            </li>
          ))}
        </ol>
      )}

      {(comps.method || comps.sources.length > 0) && (
        <div className="run-comps-sources">
          {comps.method && (
            <span className="run-comps-muted">{comps.method}</span>
          )}
          {comps.sources.map((url) => (
            <NoteLink key={url} href={url}>
              {sourceLabel(url)}
            </NoteLink>
          ))}
        </div>
      )}
    </div>
  );
}

// A run of plain notes text, with any Question / Answer table in it laid
// out as label / value rows.
// Plain notes as written, with each call's note in bold.
function PlainText({ text }) {
  return (
    <p className="comps-note-text">
      {text.split("\n").map((line, i) => (
        <Fragment key={i}>
          {i > 0 && "\n"}
          {CALL_LINE.test(line.trim()) ? <strong>{line}</strong> : line}
        </Fragment>
      ))}
    </p>
  );
}

function NoteText({ text }) {
  const table = splitQaTable(text);
  if (!table) return <PlainText text={text} />;
  return (
    <>
      {table.before && <PlainText text={table.before} />}
      <div className="notes-qa">
        {table.title && <div className="notes-qa-title">{table.title}</div>}
        <dl className="notes-qa-table">
          {table.rows.map((row, i) => (
            <div key={i} className="notes-qa-row">
              <dt>{row.question}</dt>
              <dd>{row.answer}</dd>
            </div>
          ))}
        </dl>
      </div>
      {table.after && <NoteText text={table.after} />}
    </>
  );
}

// Notes with any comps notes in them laid out like the comps window, and
// Question / Answer tables as rows; everything else stays as written. With the
// lead or deal they're on (`record`), its comps show its ARV, the same as
// everywhere else, and not the one from when they were run. A vacant lot keeps
// its comps' value.
export default function CompsNoteView({ notes, record, className = "" }) {
  const arv = record?.compsResult?.lot ? null : parseMoney(record?.arv);
  return (
    <div className={`comps-note-view ${className}`.trim()}>
      {splitCompsNotes(notes).map((seg, i) =>
        seg.type === "comps" ? (
          <CompsNote key={i} comps={seg.comps} arv={arv} />
        ) : (
          <NoteText key={i} text={seg.text} />
        ),
      )}
    </div>
  );
}

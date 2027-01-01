import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calculator,
  Check,
  ChartColumn,
  FileSignature,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import Modal from "../modal/Modal";
import FavoriteButton from "./FavoriteButton";
import YweSpinner from "../loader/YweSpinner";
import useMinLoading from "../loader/useMinLoading";
import { StreetViewPane } from "../elements/StreetView";
import DealAnalysisModal from "../dealAnalyzer/components/quickAnalysis/DealAnalysisModal";
import { smsHref } from "../leads/components/LeadTableCells";
import { useDial } from "../leads/dialer/dialContext";
import LeadCompsPanel from "../leads/comps/LeadCompsPanel";
import { leadComps, medianPricePerSqft } from "../leads/comps/leadComps";
import { displayPhone } from "../../utils/utils";
import {
  HOME_TYPES,
  belowZestimate,
  keywordLabel,
  listingArv,
  money,
  pricePerSqft,
} from "./marketDeals";
import { listingRecord } from "./listingRecord";
import { ActionButton } from "../elements/ModalActions";
import ArvHighlight from "../elements/ArvHighlight";
import { useMuseAnalysis } from "../museAnalysis/useMuseAnalysis";
import { listingRecordId } from "../museAnalysis/museRecordIds";
import { museArv, museArvNumber } from "../../utils/museArvShared";
import AnalyzeWithAiButton from "../museAnalysis/AnalyzeWithAiButton";
import MuseAnalysisModal from "../museAnalysis/MuseAnalysisModal";
import MuseAnalysisSection from "../museAnalysis/MuseAnalysisSection";
import LoiModal from "./loi/LoiModal";
import SmsChatPanel from "../sms/SmsChatPanel";

function Gallery({ photos, alt }) {
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [photos]);
  if (!photos.length) {
    return (
      <div className="omd-gallery-empty">
        <ImageOff size={28} />
        No photos
      </div>
    );
  }
  const go = (step) =>
    setIndex((i) => (i + step + photos.length) % photos.length);
  return (
    <div className="omd-gallery">
      <div className="omd-gallery-main">
        <img src={photos[index]} alt={`${alt}, photo ${index + 1}`} />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="omd-gallery-nav omd-gallery-prev"
              onClick={() => go(-1)}
              aria-label="Previous photo"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="omd-gallery-nav omd-gallery-next"
              onClick={() => go(1)}
              aria-label="Next photo"
            >
              <ChevronRight size={20} />
            </button>
            <span className="omd-gallery-count">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="omd-gallery-strip">
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              className={i === index ? "active" : ""}
              onClick={() => setIndex(i)}
              aria-label={`Photo ${i + 1}`}
            >
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// The text the Text button starts, about this listing.
export function listingTextMessage(address) {
  return `Hi, I wanted to reach out in regards to your listing for ${address}. Is it still available?`;
}

// Everyone the listing names, each with Call and Text (or Email) buttons.
// Call opens the power dialer (about the home at `address`); Text opens
// Messages with `message` already written.
function Contacts({ contacts, message, address, onChat }) {
  const dial = useDial();
  if (!contacts.length) {
    return <p className="omd-muted">Zillow and Redfin don't list a contact.</p>;
  }
  return (
    <ul className="omd-contacts">
      {contacts.map((c) => (
        <li key={`${c.role}-${c.name}-${c.phone}`}>
          <div className="omd-contact-who">
            <span className="omd-contact-role">{c.role}</span>
            <strong>{c.name || "—"}</strong>
            {c.phone && (
              <span className="omd-muted">{displayPhone(c.phone)}</span>
            )}
          </div>
          <div className="omd-contact-actions">
            {c.phone && (
              <>
                {dial && (
                  <ActionButton
                    icon={Phone}
                    label="Call"
                    title="Call through the power dialer, from the business number"
                    onClick={() =>
                      dial({
                        phone: c.phone,
                        name: [c.name, c.role].filter(Boolean).join(" · "),
                        address,
                        source: "On Market Deals",
                      })
                    }
                  />
                )}
                {onChat && (
                  <ActionButton
                    icon={MessageSquare}
                    tone="primary"
                    label="Chat"
                    title="Text inside the CRM from (218) 400-7188"
                    onClick={() => onChat(c)}
                  />
                )}
                <a
                  className="action-btn action-btn--default"
                  href={smsHref(c.phone, message)}
                >
                  <MessageSquare size={14} />
                  Text
                </a>
              </>
            )}
            {c.email && (
              <a
                className="action-btn action-btn--default"
                href={`mailto:${c.email}`}
              >
                <Mail size={14} />
                Email
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

// How the asking price stacks up against the comps' ARV: the share of
// ARV it asks, the spread, and the 70%-of-ARV ceiling investors start from
// (before repairs), with the comps' median $/sq ft and the rent estimate.
function DealSnapshot({ price, comps }) {
  const arv = comps?.arv;
  if (!(arv > 0)) return null;
  const ppsf = medianPricePerSqft(comps.comps);
  const share = price > 0 ? price / arv : null;
  const spread = price > 0 ? arv - price : null;
  const verdict =
    share === null
      ? null
      : share <= 0.7
        ? ["omd-good", "At or under 70% of ARV"]
        : share <= 0.85
          ? ["omd-fair", "Above 70% of ARV — negotiate"]
          : ["omd-poor", "Close to or over ARV"];
  return (
    <div className="omd-snapshot">
      <div className="omd-snapshot-arv">
        <span>{comps.lot ? "Lot value" : "After repair value"}</span>
        <strong>{money(arv)}</strong>
        {verdict && (
          <span className={`omd-verdict ${verdict[0]}`}>{verdict[1]}</span>
        )}
      </div>
      <dl className="omd-snapshot-figures">
        <div>
          <dt>Asking price</dt>
          <dd>{money(price)}</dd>
        </div>
        <div>
          <dt>Asking as % of ARV</dt>
          <dd>{share !== null ? `${Math.round(share * 100)}%` : "—"}</dd>
        </div>
        <div>
          <dt>Spread to ARV</dt>
          <dd className={spread > 0 ? "omd-under" : undefined}>
            {spread !== null
              ? `${spread < 0 ? "−" : ""}${money(Math.abs(spread))}`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>70% of ARV</dt>
          <dd>{money(arv * 0.7)}</dd>
          <span className="omd-muted">before repairs</span>
        </div>
        <div>
          <dt>Comps median $/sq ft</dt>
          <dd>{money(ppsf)}</dd>
        </div>
        <div>
          <dt>Rent estimate</dt>
          <dd>{comps.rent > 0 ? `${money(comps.rent)}/mo` : "—"}</dd>
        </div>
      </dl>
    </div>
  );
}

// Muse's comps for the listing, once asked for with Run comps: ARV
// snapshot, then the comps table and map (the lead windows' comps panel).
function CompsSection({ listing: l, compsState, aiArv }) {
  const { saved, run, useArv } = compsState;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function handleUseArv() {
    setSaving(true);
    setError("");
    try {
      await useArv();
    } catch (err) {
      console.error("Couldn't use the ARV", err);
      setError("Couldn't save the ARV. Try again.");
    } finally {
      setSaving(false);
    }
  }
  let body;
  let action = null;
  if (saved) {
    const comps = leadComps({ address: l.address, compsResult: saved.result });
    action = (
      <button type="button" className="omd-open-btn" onClick={run}>
        Run again
      </button>
    );
    body = (
      <>
        <DealSnapshot price={l.price} comps={comps} />
        {comps?.arv > 0 && (
          <div className="omd-arv-use">
            {saved.arv === comps.arv ? (
              <span className="omd-muted">
                {money(saved.arv)} is the {comps.lot ? "lot value" : "ARV"} in
                use: it fills Analyze.
              </span>
            ) : (
              <>
                <ActionButton
                  label={comps.lot ? "Use lot value" : "Use ARV"}
                  onClick={handleUseArv}
                  busy={saving}
                  disabled={saving}
                />
                <span className="omd-muted">
                  {saved.arv > 0
                    ? `Analyze still uses ${money(saved.arv)}.`
                    : aiArv > 0
                      ? `Analyze still uses the AI analysis's ${money(aiArv)}.`
                      : "Fills it in Analyze."}
                </span>
              </>
            )}
            {error && (
              <span className="omd-over" role="alert">
                {error}
              </span>
            )}
          </div>
        )}
        {saved.summary && (
          <p className="omd-muted omd-comps-summary">{saved.summary}</p>
        )}
        {comps?.comps.length ? (
          <LeadCompsPanel
            comps={comps}
            lead={{ address: l.address, askingPrice: String(l.price ?? "") }}
          />
        ) : (
          <p className="omd-muted">No comparable sales were found nearby.</p>
        )}
      </>
    );
  } else {
    body = (
      <div className="omd-comps-empty">
        <span className="omd-muted">
          Muse finds the comps. Run comps to see this home's after repair value
          and the comparable sales nearby.
        </span>
        <ActionButton
          icon={ChartColumn}
          label="Run comps"
          tone="primary"
          onClick={run}
        />
      </div>
    );
  }
  return (
    <section className="omd-comps">
      <div className="omd-comps-head">
        <h3 className="omd-modal-heading">ARV &amp; comparable sales</h3>
        {action}
      </div>
      {body}
    </section>
  );
}

// Adds the listing to the Dashboard, or says where the home already is: a
// deal opens from here. `crmState`: { conflict, add, openDeal }.
function CrmButton({ crmState, disabled }) {
  const { conflict, add, openDeal } = crmState;
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  async function handleAdd() {
    setAdding(true);
    setError("");
    try {
      await add();
    } catch (err) {
      console.error("Couldn't add the listing to the CRM", err);
      setError("Couldn't add it to the CRM. Try again.");
    } finally {
      setAdding(false);
    }
  }
  if (conflict?.where === "the CRM") {
    return (
      <ActionButton
        icon={Check}
        label="In CRM: open"
        onClick={() => openDeal?.(conflict.record)}
        title="This home is on the Dashboard. Click to see it there."
      />
    );
  }
  return (
    <>
      <ActionButton
        icon={Plus}
        label={conflict ? `In ${conflict.where}` : "Add to CRM"}
        onClick={handleAdd}
        busy={adding}
        disabled={Boolean(conflict) || adding || disabled}
        title={
          conflict
            ? `This home is already in ${conflict.where}. Add it to the CRM from there.`
            : "Make a Dashboard deal from this listing, with its agent, comps and ARV"
        }
      />
      {error && (
        <span className="omd-over" role="alert">
          {error}
        </span>
      )}
    </>
  );
}

// Everything about one listing. Its Zillow or Redfin page's details (photos,
// description, contacts) and its comps run are loaded by the page and
// passed in `detailsState` ({ details, loading, error, retry }) and
// `compsState` ({ saved, run, useArv }).
export default function ListingDetailsModal({
  listing: l,
  detailsState,
  compsState,
  favorite,
  onToggleFavorite,
  loiSent,
  onLoiSent,
  currentUserId,
  crmState,
  onClose,
}) {
  const [museOpen, setMuseOpen] = useState(false);
  const [loiOpen, setLoiOpen] = useState(false);
  const [chatContact, setChatContact] = useState(null);
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  // Photos or Street View in the media area; null = photos when there are
  // any, else Street View.
  const [mediaTab, setMediaTab] = useState(null);
  const showLoading = useMinLoading(Boolean(detailsState?.loading));
  const { lastDone: aiAnalysis } = useMuseAnalysis(
    l ? listingRecordId(l.id) : null,
  );
  if (!l) return null;
  const { details, loading, error, retry } = detailsState;
  const aiRecord = listingRecord(l, details, compsState?.saved);
  const under = belowZestimate(l);
  const ppsf = pricePerSqft(l);
  const yearBuilt = details?.yearBuilt || l.yearBuilt;
  const hoa = details?.hoa ?? l.hoa;
  const photos = details?.photos?.length
    ? details.photos
    : l.photo
      ? [l.photo]
      : [];
  const media = mediaTab || (photos.length ? "photos" : "street");
  const location =
    l.lat != null && l.lng != null ? { lat: l.lat, lng: l.lng } : undefined;
  // The Analyze window's inputs: list price as the asking price, and the ARV
  // the user chose with Use ARV, else the AI analysis's.
  const chosenArv = compsState?.saved?.arv;
  const aiArv = museArvNumber(aiAnalysis);
  const arv = listingArv(compsState?.saved, aiArv);
  const savedComps = compsState?.saved
    ? leadComps({ address: l.address, compsResult: compsState.saved.result })
    : null;
  const analysisItem = {
    address: l.address,
    state: l.state,
    askingPrice: l.price ? String(l.price) : "",
    squareFootage: l.sqft ? String(l.sqft) : "",
    arv: arv > 0 ? String(Math.round(arv)) : "",
    // Says when it was valued as a vacant lot.
    compsResult: compsState?.saved?.result,
  };
  const facts = [
    ["Beds", l.beds ?? "—"],
    ["Baths", l.baths ?? "—"],
    ["Living area", l.sqft ? `${l.sqft.toLocaleString("en-US")} sq ft` : "—"],
    ["Lot", l.lotSqft ? `${l.lotSqft.toLocaleString("en-US")} sq ft` : "—"],
    ["Year built", yearBuilt || "—"],
    ["Type", HOME_TYPES[l.homeType] || l.propertyType || "—"],
    ["Price / sq ft", ppsf ? money(ppsf) : "—"],
    ["Rent Zestimate", l.rentZestimate ? `${money(l.rentZestimate)}/mo` : "—"],
    ["Tax assessed", money(l.taxAssessedValue)],
    ["HOA", hoa ? `${money(hoa)}/mo` : "—"],
    ["Days on market", l.daysOnMarket ?? "—"],
    ["Listed", details?.datePosted || "—"],
    [
      "MLS #",
      [details?.mlsId || l.mls, details?.mlsName && `(${details.mlsName})`]
        .filter(Boolean)
        .join(" ") || "—",
    ],
    [
      "Zillow views / saves",
      details?.pageViews != null
        ? `${details.pageViews.toLocaleString("en-US")} / ${details.saves ?? 0}`
        : "—",
    ],
    // Only homes imported from Redfin have these.
    ...(l.location ? [["Location", l.location]] : []),
    ...(l.mlsSource ? [["MLS source", l.mlsSource]] : []),
  ];
  const saleType = details?.saleType || l.saleType;

  if (chatContact) {
    const heroPhoto = photos?.[0] || l.photo || "";
    return createPortal(
      <div
        className="sms-split-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={`Chat about ${l.address}`}
      >
        <div className="sms-split-topbar">
          <div className="sms-split-topbar-left">
            <button
              type="button"
              className="action-btn action-btn--default"
              onClick={() => setChatContact(null)}
            >
              <ArrowLeft size={14} />
              Back to Listing
            </button>
            <div className="sms-split-heading">
              <strong>
                {chatContact.name || displayPhone(chatContact.phone)}
              </strong>
              <span>
                {l.address} · {displayPhone(chatContact.phone)}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="sms-drawer-close"
            onClick={onClose}
            aria-label="Close chat view"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sms-split-body">
          <div className="sms-split-left">
            {heroPhoto && (
              <img
                src={heroPhoto}
                alt={l.address}
                className="sms-split-photo"
              />
            )}
            <div className="sms-split-price-row">
              <span className="sms-split-price">{money(l.price)}</span>
              {details?.contacts && (
                <Contacts
                  contacts={[chatContact]}
                  address={l.address}
                  message={listingTextMessage(l.street || l.address)}
                />
              )}
            </div>
            <div className="sms-split-card">
              <h4>Property Details</h4>
              <div className="sms-split-facts">
                {facts.slice(0, 9).map(([label, value]) => (
                  <div key={label} className="sms-split-fact">
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </div>
            {details?.description && (
              <div className="sms-split-card">
                <h4>Description</h4>
                <p className="sms-split-desc">{details.description}</p>
              </div>
            )}
          </div>

          <div className="sms-split-right">
            <SmsChatPanel
              phones={[chatContact.phone]}
              userId={currentUserId}
              recordType="on-market"
              recordId={l.zpid || l.id || ""}
              address={l.address || ""}
              contactName={chatContact.name || ""}
            />
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        <span className="omd-modal-title">
          {l.street || l.address}
          <span className="omd-muted">
            {[l.city, [l.state, l.zip].filter(Boolean).join(" ")]
              .filter(Boolean)
              .join(", ")}
          </span>
        </span>
      }
      className="omd-modal"
      style={{ width: "min(1100px, 96vw)", maxWidth: "min(1100px, 96vw)" }}
    >
      <div className="omd-modal-body">
        <div className="omd-modal-media">
          <div
            className="omd-media-tabs"
            role="tablist"
            aria-label="Photos or Street View"
          >
            {[
              ["photos", `Photos${photos.length ? ` (${photos.length})` : ""}`],
              ["street", "Street View"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={media === value}
                className={`omd-media-tab${media === value ? " is-active" : ""}`}
                onClick={() => setMediaTab(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {media === "street" ? (
            <StreetViewPane
              key={l.address}
              address={l.address}
              location={location}
              className="omd-street-view"
            />
          ) : (
            <Gallery photos={photos} alt={l.street || l.address} />
          )}
          <div className="omd-links">
            {l.zillowUrl && (
              <a href={l.zillowUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={13} />
                Zillow
              </a>
            )}
            {l.redfinUrl && (
              <a href={l.redfinUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={13} />
                Redfin
              </a>
            )}
          </div>

          {/* Under the photos, so the two columns run about even. */}
          {l.keywords?.length > 0 && (
            <section className="omd-modal-card">
              <h3 className="omd-modal-heading">Matched keywords</h3>
              <div className="omd-keywords">
                {l.keywords.map((k) => (
                  <span key={k} className="omd-keyword">
                    {keywordLabel(k)}
                  </span>
                ))}
              </div>
            </section>
          )}

          {details?.description && (
            <section className="omd-modal-card">
              <h3 className="omd-modal-heading">Description</h3>
              <p className="omd-description">{details.description}</p>
            </section>
          )}
        </div>

        <div className="omd-modal-info">
          <div className="omd-modal-price">
            <strong>{money(l.price)}</strong>
            {saleType && <span className="omd-sale-type">{saleType}</span>}
            <FavoriteButton
              favorite={favorite}
              onToggle={onToggleFavorite}
              withLabel
            />
            <ActionButton
              icon={Calculator}
              label="Analyze"
              onClick={() => setAnalyzeOpen(true)}
              title="Wholesale and novation numbers from the ARV, with a report"
            />
            {/* The agent's details come with the page's. */}
            {crmState && (
              <CrmButton
                crmState={{ ...crmState, add: () => crmState.add(aiArv) }}
                disabled={loading}
              />
            )}
            {/* Once the page's details are in (or failed): Muse gets them. */}
            <AnalyzeWithAiButton
              record={aiRecord}
              kind="listing"
              onClick={() => setMuseOpen(true)}
              disabled={loading}
            />
            <ActionButton
              icon={FileSignature}
              label={loiSent ? "Send LOI again" : "Send LOI"}
              tone="primary"
              onClick={() => setLoiOpen(true)}
              title="Email the listing agent a letter of intent to buy this home"
            />
          </div>
          {loiSent && (
            <div className="omd-loi-sent">
              LOI for {loiSent.price || "this home"} sent to {loiSent.toEmail}{" "}
              on{" "}
              {new Date(loiSent.sentAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          )}
          {l.zestimate > 0 && (
            <div className="omd-zestimate">
              Zestimate {money(l.zestimate)}
              {under !== null && (
                <span className={under > 0 ? "omd-under" : "omd-over"}>
                  {" · "}
                  {Math.abs(Math.round(under * 100))}%{" "}
                  {under > 0 ? "under" : "over"}
                </span>
              )}
            </div>
          )}

          <ArvHighlight
            arv={chosenArv}
            compsArv={savedComps?.arv}
            compsDate={savedComps?.date}
            lot={savedComps?.lot}
            aiArv={museArv(aiAnalysis)}
          />

          <MuseAnalysisSection
            recordId={aiRecord.id}
            record={aiRecord}
            userId={currentUserId}
            sectionClass="omd-ai-analysis"
            labelClass="omd-modal-heading"
          />

          <section>
            <h3 className="omd-modal-heading">Listing contacts</h3>
            {showLoading ? (
              <YweSpinner
                size="sm"
                label={`Loading the agent's details from ${l.zillowUrl ? "Zillow" : "Redfin"}…`}
              />
            ) : details ? (
              <Contacts
                contacts={details.contacts}
                address={l.address}
                message={listingTextMessage(l.street || l.address)}
                onChat={(c) => setChatContact(c)}
              />
            ) : (
              <div className="omd-details-error">
                <span>{error || "Couldn't load the contacts."}</span>
                <ActionButton label="Try again" onClick={retry} />
              </div>
            )}
          </section>

          <section>
            <h3 className="omd-modal-heading">Details</h3>
            <dl className="omd-details omd-details--modal">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              {details?.facts
                ?.filter((f) => f.label !== "Year Built")
                .map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
            </dl>
          </section>
        </div>

        <CompsSection listing={l} compsState={compsState} aiArv={aiArv} />
      </div>
      {analyzeOpen && (
        <DealAnalysisModal
          isOpen
          onClose={() => setAnalyzeOpen(false)}
          item={analysisItem}
          address={l.address}
        />
      )}
      <MuseAnalysisModal
        isOpen={museOpen}
        onClose={() => setMuseOpen(false)}
        record={aiRecord}
        kind="listing"
        userId={currentUserId}
      />
      {loiOpen && (
        <LoiModal
          listing={l}
          contacts={details?.contacts || []}
          onClose={() => setLoiOpen(false)}
          onSent={onLoiSent}
        />
      )}
    </Modal>
  );
}

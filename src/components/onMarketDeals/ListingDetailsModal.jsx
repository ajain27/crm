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
import ListingNotes from "./ListingNotes";
import AgentContactForm from "./AgentContactForm";
import { listedAgent, missesAgentDetails } from "./agentContact";
import LoiModal from "./loi/LoiModal";
import UnreadSmsBadge from "../sms/UnreadSmsBadge";
import SmsChatPanel from "../sms/SmsChatPanel";
import { ON_MARKET_DEALS_TEXT } from "../../constants/strings";

function Gallery({ photos, alt }) {
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [photos]);
  if (!photos.length) {
    return (
      <div className="omd-gallery-empty">
        <ImageOff size={28} />
        {ON_MARKET_DEALS_TEXT.noPhotos}
      </div>
    );
  }
  const go = (step) =>
    setIndex((i) => (i + step + photos.length) % photos.length);
  return (
    <div className="omd-gallery">
      <div className="omd-gallery-main">
        <img
          src={photos[index]}
          alt={ON_MARKET_DEALS_TEXT.photo(alt, index + 1)}
        />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="omd-gallery-nav omd-gallery-prev"
              onClick={() => go(-1)}
              aria-label={ON_MARKET_DEALS_TEXT.previousPhoto}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="omd-gallery-nav omd-gallery-next"
              onClick={() => go(1)}
              aria-label={ON_MARKET_DEALS_TEXT.nextPhoto}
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
              aria-label={ON_MARKET_DEALS_TEXT.photo2(i + 1)}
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
  return ON_MARKET_DEALS_TEXT.hiIWantedToReachOut(address);
}

// Everyone the listing names, each with Call and Text (or Email) buttons.
// Call opens the power dialer (about the home at `address`); Text opens
// Messages with `message` already written.
function Contacts({ contacts, message, address, onChat }) {
  const dial = useDial();
  if (!contacts.length) {
    return (
      <p className="omd-muted">
        {ON_MARKET_DEALS_TEXT.zillowAndRedfinDontListA}
      </p>
    );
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
                    label={ON_MARKET_DEALS_TEXT.call}
                    title={ON_MARKET_DEALS_TEXT.callThroughThePowerDialerFrom}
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
                  <>
                    <ActionButton
                      icon={MessageSquare}
                      tone="primary"
                      label={ON_MARKET_DEALS_TEXT.chat}
                      title={ON_MARKET_DEALS_TEXT.textInsideTheCrmFrom218}
                      onClick={() => onChat(c)}
                    />
                    <UnreadSmsBadge phones={[c.phone]} />
                  </>
                )}
                <a
                  className="action-btn action-btn--default"
                  href={smsHref(c.phone, message)}
                >
                  <MessageSquare size={14} />
                  {ON_MARKET_DEALS_TEXT.text}
                </a>
              </>
            )}
            {c.email && (
              <a
                className="action-btn action-btn--default"
                href={`mailto:${c.email}`}
              >
                <Mail size={14} />
                {ON_MARKET_DEALS_TEXT.email}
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
        ? ["omd-good", ON_MARKET_DEALS_TEXT.atOrUnder70OfArv]
        : share <= 0.85
          ? ["omd-fair", ON_MARKET_DEALS_TEXT.above70OfArvNegotiate]
          : ["omd-poor", ON_MARKET_DEALS_TEXT.closeToOrOverArv];
  return (
    <div className="omd-snapshot">
      <div className="omd-snapshot-arv">
        <span>
          {comps.lot
            ? ON_MARKET_DEALS_TEXT.lotValue
            : ON_MARKET_DEALS_TEXT.afterRepairValue}
        </span>
        <strong>{money(arv)}</strong>
        {verdict && (
          <span className={`omd-verdict ${verdict[0]}`}>{verdict[1]}</span>
        )}
      </div>
      <dl className="omd-snapshot-figures">
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.askingPrice}</dt>
          <dd>{money(price)}</dd>
        </div>
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.askingAsOfArv}</dt>
          <dd>{share !== null ? `${Math.round(share * 100)}%` : "—"}</dd>
        </div>
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.spreadToArv}</dt>
          <dd className={spread > 0 ? "omd-under" : undefined}>
            {spread !== null
              ? `${spread < 0 ? "−" : ""}${money(Math.abs(spread))}`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.n70OfArv}</dt>
          <dd>{money(arv * 0.7)}</dd>
          <span className="omd-muted">
            {ON_MARKET_DEALS_TEXT.beforeRepairs}
          </span>
        </div>
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.compsMedianSqFt}</dt>
          <dd>{money(ppsf)}</dd>
        </div>
        <div>
          <dt>{ON_MARKET_DEALS_TEXT.rentEstimate}</dt>
          <dd>
            {comps.rent > 0 ? ON_MARKET_DEALS_TEXT.mo(money(comps.rent)) : "—"}
          </dd>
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
      setError(ON_MARKET_DEALS_TEXT.couldntSaveTheArvTryAgain);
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
        {ON_MARKET_DEALS_TEXT.runAgain}
      </button>
    );
    body = (
      <>
        <DealSnapshot price={l.price} comps={comps} />
        {comps?.arv > 0 && (
          <div className="omd-arv-use">
            {saved.arv === comps.arv ? (
              <span className="omd-muted">
                {money(saved.arv)} {ON_MARKET_DEALS_TEXT.isThe}{" "}
                {comps.lot
                  ? ON_MARKET_DEALS_TEXT.lotValue2
                  : ON_MARKET_DEALS_TEXT.arv}{" "}
                {ON_MARKET_DEALS_TEXT.inUseItFillsAnalyze}
              </span>
            ) : (
              <>
                <ActionButton
                  label={
                    comps.lot
                      ? ON_MARKET_DEALS_TEXT.useLotValue
                      : ON_MARKET_DEALS_TEXT.useArv
                  }
                  onClick={handleUseArv}
                  busy={saving}
                  disabled={saving}
                />
                <span className="omd-muted">
                  {saved.arv > 0
                    ? ON_MARKET_DEALS_TEXT.analyzeStillUses(money(saved.arv))
                    : aiArv > 0
                      ? ON_MARKET_DEALS_TEXT.analyzeStillUsesTheAiAnalysiss(
                          money(aiArv),
                        )
                      : ON_MARKET_DEALS_TEXT.fillsItInAnalyze}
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
          <p className="omd-muted">
            {ON_MARKET_DEALS_TEXT.noComparableSalesWereFoundNearby}
          </p>
        )}
      </>
    );
  } else {
    body = (
      <div className="omd-comps-empty">
        <span className="omd-muted">
          {ON_MARKET_DEALS_TEXT.museFindsTheCompsRunComps}
        </span>
        <ActionButton
          icon={ChartColumn}
          label={ON_MARKET_DEALS_TEXT.runComps}
          tone="primary"
          onClick={run}
        />
      </div>
    );
  }
  return (
    <section className="omd-comps">
      <div className="omd-comps-head">
        <h3 className="omd-modal-heading">
          {ON_MARKET_DEALS_TEXT.arvComparableSales}
        </h3>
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
      setError(ON_MARKET_DEALS_TEXT.couldntAddItToTheCrm);
    } finally {
      setAdding(false);
    }
  }
  if (conflict?.where === "the CRM") {
    return (
      <ActionButton
        icon={Check}
        label={ON_MARKET_DEALS_TEXT.inCrmOpen}
        onClick={() => openDeal?.(conflict.record)}
        title={ON_MARKET_DEALS_TEXT.thisHomeIsOnTheDashboard}
      />
    );
  }
  return (
    <>
      <ActionButton
        icon={Plus}
        label={
          conflict
            ? ON_MARKET_DEALS_TEXT.in(conflict.where)
            : ON_MARKET_DEALS_TEXT.addToCrm
        }
        onClick={handleAdd}
        busy={adding}
        disabled={Boolean(conflict) || adding || disabled}
        title={
          conflict
            ? ON_MARKET_DEALS_TEXT.thisHomeIsAlreadyInAdd(conflict.where)
            : ON_MARKET_DEALS_TEXT.makeADashboardDealFromThis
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
// `compsState` ({ saved, run, useArv }). `notesState`: see ListingNotes.
// `contactsState`: { found (the page's contacts), contacts (with what the
// user added), agent, save }; `save` is missing when nobody is signed in.
export default function ListingDetailsModal({
  listing: l,
  detailsState,
  compsState,
  notesState,
  contactsState,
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
  const { found, contacts, agent, save: saveAgent } = contactsState;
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
    [ON_MARKET_DEALS_TEXT.beds, l.beds ?? "—"],
    [ON_MARKET_DEALS_TEXT.baths, l.baths ?? "—"],
    [
      ON_MARKET_DEALS_TEXT.livingArea,
      l.sqft ? `${l.sqft.toLocaleString("en-US")} sq ft` : "—",
    ],
    [
      ON_MARKET_DEALS_TEXT.lot,
      l.lotSqft ? `${l.lotSqft.toLocaleString("en-US")} sq ft` : "—",
    ],
    [ON_MARKET_DEALS_TEXT.yearBuilt2, yearBuilt || "—"],
    [
      ON_MARKET_DEALS_TEXT.type,
      HOME_TYPES[l.homeType] || l.propertyType || "—",
    ],
    [ON_MARKET_DEALS_TEXT.priceSqFt, ppsf ? money(ppsf) : "—"],
    [
      ON_MARKET_DEALS_TEXT.rentZestimate,
      l.rentZestimate ? `${money(l.rentZestimate)}/mo` : "—",
    ],
    [ON_MARKET_DEALS_TEXT.taxAssessed, money(l.taxAssessedValue)],
    [ON_MARKET_DEALS_TEXT.hoa, hoa ? `${money(hoa)}/mo` : "—"],
    [ON_MARKET_DEALS_TEXT.daysOnMarket2, l.daysOnMarket ?? "—"],
    [ON_MARKET_DEALS_TEXT.listed, details?.datePosted || "—"],
    [
      ON_MARKET_DEALS_TEXT.mls,
      [details?.mlsId || l.mls, details?.mlsName && `(${details.mlsName})`]
        .filter(Boolean)
        .join(" ") || "—",
    ],
    [
      ON_MARKET_DEALS_TEXT.zillowViewsSaves,
      details?.pageViews != null
        ? `${details.pageViews.toLocaleString("en-US")} / ${details.saves ?? 0}`
        : "—",
    ],
    // Only homes imported from Redfin have these.
    ...(l.location ? [[ON_MARKET_DEALS_TEXT.location, l.location]] : []),
    ...(l.mlsSource ? [[ON_MARKET_DEALS_TEXT.mlsSource, l.mlsSource]] : []),
  ];
  const saleType = details?.saleType || l.saleType;

  if (chatContact) {
    const heroPhoto = photos?.[0] || l.photo || "";
    return createPortal(
      <div
        className="sms-split-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={ON_MARKET_DEALS_TEXT.chatAbout(l.address)}
      >
        <div className="sms-split-topbar">
          <div className="sms-split-topbar-left">
            <button
              type="button"
              className="action-btn action-btn--default"
              onClick={() => setChatContact(null)}
            >
              <ArrowLeft size={14} />
              {ON_MARKET_DEALS_TEXT.backToListing}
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
            aria-label={ON_MARKET_DEALS_TEXT.closeChatView}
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
              <Contacts
                contacts={[chatContact]}
                address={l.address}
                message={listingTextMessage(l.street || l.address)}
              />
            </div>
            <div className="sms-split-card">
              <h4>{ON_MARKET_DEALS_TEXT.propertyDetails}</h4>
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
                <h4>{ON_MARKET_DEALS_TEXT.description}</h4>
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
            aria-label={ON_MARKET_DEALS_TEXT.photosOrStreetView}
          >
            {[
              [
                "photos",
                ON_MARKET_DEALS_TEXT.photos(
                  photos.length ? ` (${photos.length})` : "",
                ),
              ],
              ["street", ON_MARKET_DEALS_TEXT.streetView],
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
                {ON_MARKET_DEALS_TEXT.zillow}
              </a>
            )}
            {l.redfinUrl && (
              <a href={l.redfinUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={13} />
                {ON_MARKET_DEALS_TEXT.redfin}
              </a>
            )}
          </div>

          {/* Under the photos, so the two columns run about even. */}
          {l.keywords?.length > 0 && (
            <section className="omd-modal-card">
              <h3 className="omd-modal-heading">
                {ON_MARKET_DEALS_TEXT.matchedKeywords}
              </h3>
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
              <h3 className="omd-modal-heading">
                {ON_MARKET_DEALS_TEXT.description}
              </h3>
              <p className="omd-description">{details.description}</p>
            </section>
          )}

          <ArvHighlight
            arv={chosenArv}
            compsArv={savedComps?.arv}
            compsDate={savedComps?.date}
            lot={savedComps?.lot}
            aiArv={museArv(aiAnalysis)}
          />

          {notesState && <ListingNotes key={l.id} notesState={notesState} />}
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
              label={ON_MARKET_DEALS_TEXT.analyze}
              onClick={() => setAnalyzeOpen(true)}
              title={ON_MARKET_DEALS_TEXT.wholesaleAndNovationNumbersFromThe}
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
              label={
                loiSent
                  ? ON_MARKET_DEALS_TEXT.sendLoiAgain
                  : ON_MARKET_DEALS_TEXT.sendLoi
              }
              tone="primary"
              onClick={() => setLoiOpen(true)}
              title={ON_MARKET_DEALS_TEXT.emailTheListingAgentALetter}
            />
          </div>
          {loiSent && (
            <div className="omd-loi-sent">
              {ON_MARKET_DEALS_TEXT.loiFor}{" "}
              {loiSent.price || ON_MARKET_DEALS_TEXT.thisHome}{" "}
              {ON_MARKET_DEALS_TEXT.sentTo} {loiSent.toEmail}{" "}
              {ON_MARKET_DEALS_TEXT.on}{" "}
              {new Date(loiSent.sentAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          )}
          {l.zestimate > 0 && (
            <div className="omd-zestimate">
              {ON_MARKET_DEALS_TEXT.zestimate} {money(l.zestimate)}
              {under !== null && (
                <span className={under > 0 ? "omd-under" : "omd-over"}>
                  {" · "}
                  {Math.abs(Math.round(under * 100))}%{" "}
                  {under > 0
                    ? ON_MARKET_DEALS_TEXT.under
                    : ON_MARKET_DEALS_TEXT.over}
                </span>
              )}
            </div>
          )}

          <MuseAnalysisSection
            recordId={aiRecord.id}
            record={aiRecord}
            kind="listing"
            userId={currentUserId}
            sectionClass="omd-ai-analysis"
            labelClass="omd-modal-heading"
          />

          <section>
            <h3 className="omd-modal-heading">
              {ON_MARKET_DEALS_TEXT.listingContacts}
            </h3>
            {showLoading ? (
              <YweSpinner
                size="sm"
                label={ON_MARKET_DEALS_TEXT.loadingTheAgentsDetailsFrom(
                  l.zillowUrl
                    ? ON_MARKET_DEALS_TEXT.zillow
                    : ON_MARKET_DEALS_TEXT.redfin,
                )}
              />
            ) : (
              <>
                {(details || contacts.length > 0) && (
                  <Contacts
                    contacts={contacts}
                    address={l.address}
                    message={listingTextMessage(l.street || l.address)}
                    onChat={(c) => setChatContact(c)}
                  />
                )}
                {!details && (
                  <div className="omd-details-error">
                    <span>
                      {error || ON_MARKET_DEALS_TEXT.couldntLoadTheContacts}
                    </span>
                    <ActionButton
                      label={ON_MARKET_DEALS_TEXT.tryAgain}
                      onClick={retry}
                    />
                  </div>
                )}
                {saveAgent && (agent || missesAgentDetails(found)) && (
                  <AgentContactForm
                    key={l.id}
                    agent={agent}
                    askName={!listedAgent(found)?.name}
                    save={saveAgent}
                  />
                )}
              </>
            )}
          </section>

          <section>
            <h3 className="omd-modal-heading">
              {ON_MARKET_DEALS_TEXT.details}
            </h3>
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
          contacts={contacts}
          onClose={() => setLoiOpen(false)}
          onSent={onLoiSent}
        />
      )}
    </Modal>
  );
}

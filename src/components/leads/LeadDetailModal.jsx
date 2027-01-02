import { useState, useEffect, useRef } from "react";
import Modal from "../modal/Modal";
import AddressAutocompleteInput from "../elements/AddressAutocompleteInput";
import { Badge } from "../elements/elements";
import { fmtCurrencyInput, formatPhone } from "../../utils/utils";
import { DEAL_TYPES } from "../crm/components/crmConfig";
import { joinName, splitName } from "./leadUtils";
import {
  ExtraDetails,
  RedfinLink,
  ZillowLink,
} from "./components/LeadTableCells";
import { LeadMainPhotoRow, useLeadPhotos } from "./components/LeadPhotos";
import { StreetViewButton } from "../elements/StreetView";
import CompsNoteView from "../crm/components/data/comps/CompsNoteView";
import { hasFormattedNotes } from "../crm/components/data/comps/notesTable";
import { useLeadComps } from "./comps/useLeadComps";
import {
  LeadHistoryTab,
  useLeadHistory,
} from "../propertyHistory/LeadHistoryTab";
import { historyToSave } from "../propertyHistory/propertyHistory";
import ArvHighlight from "../elements/ArvHighlight";
import {
  HISTORY_TABS,
  LeadCompsTab,
  LeadCompsTabBar,
  LeadRunCompsModal,
} from "./comps/LeadCompsTabs";
import { useUnreadCount } from "../sms/unreadSmsContext";
import SmsChatPanel from "../sms/SmsChatPanel";
import { LEAD_SOURCES } from "./leadsConfig";
import SellerDetailsFields, {
  OptionSelect,
} from "./components/SellerDetailsFields";
import CurrencyInput from "../elements/CurrencyInput";
import ModalActions, { ActionButton } from "../elements/ModalActions";
import DealAnalysisModal from "../dealAnalyzer/components/quickAnalysis/DealAnalysisModal";
import { Calculator, ChartColumn, HousePlus } from "lucide-react";
import MuseAnalysisModal from "../museAnalysis/MuseAnalysisModal";
import { useMuseAnalysis } from "../museAnalysis/useMuseAnalysis";
import { museArv } from "../museAnalysis/verdictAnswers";
import MuseAnalysisSection from "../museAnalysis/MuseAnalysisSection";
import SpeakButton from "../elements/SpeakButton";
import AnalyzeWithAiButton from "../museAnalysis/AnalyzeWithAiButton";
import DoNotCallSection from "./components/DoNotCallSection";
import { LEADS_TEXT } from "../../constants/strings";

function Field({ label, action, children }) {
  return (
    <div className="ldm-field">
      <span className="ldm-label">
        {label}
        {action && <span className="leads-field-action">{action}</span>}
      </span>
      {children}
    </div>
  );
}

export default function LeadDetailModal({
  isOpen,
  onClose,
  lead,
  onSave,
  isPpc = false,
  isPpl = false,
  photoStore,
  onPhotosChange,
  currentUserId,
  onHistoryLoaded,
  onAddPropertyForSeller,
  sellerProperties = [],
  onSwitchProperty,
  // The ARV saved on the lead now: an AI analysis sets it while this is open.
  liveArv,
}) {
  // A property added from this window that isn't saved yet: no photos or
  // comps until it's a lead.
  const isNewProperty = Boolean(lead?.isNewProperty);
  const [draft, setDraft] = useState({});
  // The Analyze window: wholesale and novation numbers from the ARV.
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [museOpen, setMuseOpen] = useState(false);
  const photosState = useLeadPhotos({
    lead,
    draft,
    setDraft,
    photoStore: isNewProperty ? undefined : photoStore,
    onPhotosChange,
    currentUserId,
  });
  const [saving, setSaving] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  // Every lead except a potential rental can run comps; those get a wide
  // window with a Comps tab (table and map) beside the lead's details.
  const isRental = (draft.dealType || "Wholesale") === "Potential Rental";
  const compsState = useLeadComps({
    lead,
    draft,
    setDraft,
    enabled: Boolean(lead) && !isRental && !isNewProperty,
    // The history that came with the comps saves to the lead right away.
    onRunSaved: async (note, result) => {
      if (result?.history && onHistoryLoaded) {
        await onHistoryLoaded(lead.id, historyToSave(result.history));
      }
    },
  });
  // Its ARV shows until there's one entered or from comps.
  const { lastDone: aiAnalysis } = useMuseAnalysis(
    isNewProperty ? null : lead?.id,
  );
  const historyState = useLeadHistory({
    lead,
    draft,
    setDraft,
    onLoaded: onHistoryLoaded,
  });

  // The lead as the window opened it, to tell whether it's been edited.
  const loadedRef = useRef(null);
  useEffect(() => {
    if (lead) {
      const loaded = {
        // Older leads only have a combined sellerName.
        ...(lead.firstName || lead.lastName ? {} : splitName(lead.sellerName)),
        ...lead,
        source: isPpc ? "PPC" : isPpl ? "PPL" : lead.source,
      };
      loadedRef.current = loaded;
      setDraft(loaded);
    }
    setEditingNotes(false);
  }, [lead, isPpc, isPpl]);

  // Shows an ARV saved while the window is open, unless one was typed in.
  useEffect(() => {
    const loaded = loadedRef.current;
    if (!liveArv || !loaded || liveArv === loaded.arv) return;
    const before = loaded.arv ?? "";
    loadedRef.current = { ...loaded, arv: liveArv };
    setDraft((prev) =>
      (prev.arv ?? "") === before ? { ...prev, arv: liveArv } : prev,
    );
  }, [liveArv, lead]);

  const messagePhones = [
    draft.phone,
    draft.phone2,
    ...(Array.isArray(draft.phones) ? draft.phones : []),
  ];
  const unreadMessages = useUnreadCount(messagePhones);

  if (!lead) return null;

  function set(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  // Notes with a comps note or a Question / Answer table in them show laid
  // out until "Edit notes".
  const hasFormatted = hasFormattedNotes(draft.notes);
  const showNotesView = hasFormatted && !editingNotes;

  // PPL leads are entered with full seller details, so they get the same
  // sections as other residential leads; only website PPC leads stay minimal.
  const hasSellerSection = !isRental && !isPpc;
  const canRunComps = compsState.enabled;
  const arvValue = Number(String(draft.arv || "").replace(/[^0-9.]/g, "")) || 0;
  const activeTab = compsState.tab;

  // PPC leads and rentals not on the market ask for the seller's first and
  // last name in the Property section (others have a Seller section).
  const hasNameFields = isPpc || (isRental && draft.onMarket !== "Yes");
  const hasSeller = Boolean(
    joinName(draft.firstName, draft.lastName) || draft.phone || draft.email,
  );

  // Opens a tab for another property this seller owns, in this window.
  function handleAddPropertyForSeller() {
    if (!confirmLeaving()) return;
    onAddPropertyForSeller({
      ...draft,
      sellerName: joinName(draft.firstName, draft.lastName) || draft.sellerName,
    });
  }

  // Unsaved edits are lost when another property's tab opens.
  function confirmLeaving() {
    const edited =
      loadedRef.current &&
      Object.keys({ ...draft, ...loadedRef.current }).some(
        (key) =>
          !["photos", "compsResult", "propertyHistory"].includes(key) &&
          (draft[key] ?? "") !== (loadedRef.current[key] ?? ""),
      );
    return (
      !edited || window.confirm(LEADS_TEXT.discardTheChangesYouHaventSaved)
    );
  }

  function switchProperty(property) {
    if (property.id === lead.id || !confirmLeaving()) return;
    onSwitchProperty(property);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await onSave(
        hasSellerSection || hasNameFields
          ? {
              ...draft,
              sellerName: joinName(draft.firstName, draft.lastName),
            }
          : { ...draft },
      );
      // A refused save (e.g. an address already in use) keeps it open.
      if (saved === false) return;
      onClose();
    } catch (error) {
      console.error("Failed to save lead", error);
      alert(
        LEADS_TEXT.unableToSaveLeadCheckYour(
          error?.message ? `\n\n${error.message}` : "",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  function handleApplyArv(arv) {
    if (arv > 0) set("arv", fmtCurrencyInput(String(Math.round(arv))));
  }

  const isMLS = draft.source === "MLS / Zillow";
  const _d = new Date();
  const today = `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, "0")}-${String(_d.getDate()).padStart(2, "0")}`;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <span className="ldm-title">
            <span className="ddm-title-row">
              <span>{draft.address || LEADS_TEXT.leadDetails}</span>
              <Badge value={draft.dealType || "Wholesale"} />
            </span>
            {/* Here rather than above the Address input, so that field's
                label lines up with the rest of its row. */}
            {draft.address?.trim() && (
              <span className="ldm-title-links">
                <ZillowLink address={draft.address} />
                <RedfinLink
                  address={draft.address}
                  url={draft.compsResult?.listingUrls?.redfin}
                />
                <StreetViewButton address={draft.address} />
              </span>
            )}
          </span>
        }
        className="lead-detail-modal"
        style={
          canRunComps
            ? { width: "min(1240px, 96vw)", maxWidth: "min(1240px, 96vw)" }
            : { width: "min(600px, 95vw)", maxWidth: "min(600px, 95vw)" }
        }
        actions={
          <ModalActions
            start={
              <>
                {onAddPropertyForSeller &&
                  !isRental &&
                  hasSeller &&
                  !isNewProperty && (
                    <ActionButton
                      icon={HousePlus}
                      label={LEADS_TEXT.addProperty}
                      onClick={handleAddPropertyForSeller}
                      disabled={saving}
                      title={LEADS_TEXT.addAnotherPropertyThisSellerOwns}
                    />
                  )}
                <ActionButton
                  icon={Calculator}
                  label={LEADS_TEXT.analyze}
                  onClick={() => setAnalyzeOpen(true)}
                  disabled={saving}
                  title={LEADS_TEXT.wholesaleAndNovationNumbersFromThe}
                />
                {lead?.id && !isNewProperty && (
                  <AnalyzeWithAiButton
                    record={lead}
                    kind="lead"
                    onClick={() => setMuseOpen(true)}
                    disabled={saving}
                  />
                )}
                {canRunComps && (
                  <ActionButton
                    icon={ChartColumn}
                    label={LEADS_TEXT.runComps}
                    onClick={compsState.openRun}
                    disabled={saving || !String(draft.address || "").trim()}
                    title={LEADS_TEXT.museFindsComparableSalesAndThe}
                  />
                )}
              </>
            }
            end={
              <>
                <ActionButton
                  label={LEADS_TEXT.cancel}
                  onClick={onClose}
                  disabled={saving}
                />
                <ActionButton
                  busy={saving}
                  label={saving ? LEADS_TEXT.saving : LEADS_TEXT.saveChanges}
                  tone="primary"
                  onClick={handleSave}
                  disabled={saving}
                />
              </>
            }
          />
        }
      >
        <div className="ldm-body">
          {sellerProperties.length > 1 && (
            <div
              className="ldm-property-tabs"
              role="tablist"
              aria-label={LEADS_TEXT.thisSellersProperties}
            >
              {sellerProperties.map((property) => (
                <button
                  key={property.id}
                  type="button"
                  role="tab"
                  aria-selected={property.id === lead.id}
                  className={`ldm-property-tab${property.id === lead.id ? " is-active" : ""}`}
                  onClick={() => switchProperty(property)}
                  disabled={saving}
                >
                  {String(property.address || "").split(",")[0] ||
                    LEADS_TEXT.newProperty}
                </button>
              ))}
            </div>
          )}
          <LeadCompsTabBar
            compsState={compsState}
            extraTabs={[
              ...HISTORY_TABS,
              {
                id: "messages",
                label: LEADS_TEXT.messages,
                count: unreadMessages || undefined,
              },
            ]}
          />

          {activeTab === "messages" && (
            <SmsChatPanel
              phones={messagePhones}
              userId={currentUserId}
              recordType="lead"
              recordId={lead?.id || ""}
              address={draft.address || ""}
              contactName={
                draft.sellerName ||
                [draft.firstName, draft.lastName].filter(Boolean).join(" ")
              }
            />
          )}

          {activeTab === "comps" && (
            <LeadCompsTab
              compsState={compsState}
              lead={draft}
              disabled={saving}
            />
          )}

          {(activeTab === "price-history" ||
            activeTab === "property-history") && (
            <LeadHistoryTab
              view={activeTab === "price-history" ? "price" : "property"}
              historyState={historyState}
              address={draft.address}
              disabled={saving}
            />
          )}

          {activeTab === "details" && (
            <>
              <LeadMainPhotoRow
                photosState={photosState}
                withGallery
                aside={
                  compsState.enabled || arvValue > 0 ? (
                    <ArvHighlight
                      arv={arvValue}
                      compsArv={compsState.comps?.arv}
                      compsDate={compsState.comps?.date}
                      lot={compsState.comps?.lot}
                      aiArv={museArv(aiAnalysis)}
                    />
                  ) : null
                }
              >
                <div className="main-photo-main">
                  <div className="ldm-section">
                    <div className="ldm-section-label">
                      {LEADS_TEXT.property}
                    </div>
                    <div className="ldm-grid">
                      <Field label={LEADS_TEXT.dealType}>
                        <select
                          className="ldm-input"
                          value={draft.dealType || "Wholesale"}
                          onChange={(e) => set("dealType", e.target.value)}
                        >
                          {DEAL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label={LEADS_TEXT.address}>
                        <AddressAutocompleteInput
                          className="ldm-input ldm-wide"
                          value={draft.address || ""}
                          onChange={(address) => set("address", address)}
                          placeholder={LEADS_TEXT.eG123MainStDallas}
                        />
                      </Field>
                      <Field label={LEADS_TEXT.source}>
                        {isPpc || isPpl ? (
                          <input
                            className="ldm-input"
                            value={isPpc ? "PPC" : "PPL"}
                            disabled
                          />
                        ) : (
                          <OptionSelect
                            className="ldm-input"
                            value={draft.source}
                            onChange={(v) => set("source", v)}
                            options={LEAD_SOURCES}
                            placeholder={LEADS_TEXT.selectSource}
                          />
                        )}
                      </Field>
                      {isRental && (
                        <Field label={LEADS_TEXT.onMarket}>
                          <select
                            className="ldm-input"
                            value={draft.onMarket || "No"}
                            onChange={(e) => set("onMarket", e.target.value)}
                          >
                            <option value="No">{LEADS_TEXT.no}</option>
                            <option value="Yes">{LEADS_TEXT.yes}</option>
                          </select>
                        </Field>
                      )}
                      {(isRental ? draft.onMarket === "Yes" : isMLS) && (
                        <>
                          <Field label={LEADS_TEXT.agentName}>
                            <input
                              className="ldm-input"
                              value={draft.agentName || ""}
                              onChange={(e) =>
                                set(
                                  "agentName",
                                  e.target.value.replace(/[^a-zA-Z\s'.]/g, ""),
                                )
                              }
                              placeholder={LEADS_TEXT.agentName2}
                            />
                          </Field>
                          <Field label={LEADS_TEXT.agentPhone}>
                            <input
                              className="ldm-input"
                              type="tel"
                              value={draft.agentPhone || ""}
                              onChange={(e) =>
                                set("agentPhone", formatPhone(e.target.value))
                              }
                              placeholder="555-000-0000"
                            />
                          </Field>
                        </>
                      )}
                      {isRental && draft.onMarket === "Yes" && (
                        <Field label={LEADS_TEXT.listedPrice}>
                          <CurrencyInput
                            className="ldm-input"
                            value={draft.listedPrice || ""}
                            onChange={(e) => set("listedPrice", e.target.value)}
                            placeholder="$0"
                          />
                        </Field>
                      )}
                      {hasNameFields &&
                        ["firstName", "lastName"].map((field) => (
                          <Field
                            key={field}
                            label={
                              field === "firstName"
                                ? LEADS_TEXT.sellerFirstName
                                : LEADS_TEXT.sellerLastName
                            }
                          >
                            <input
                              className="ldm-input"
                              value={draft[field] || ""}
                              onChange={(e) =>
                                set(
                                  field,
                                  e.target.value.replace(/[^a-zA-Z\s'.]/g, ""),
                                )
                              }
                              placeholder={
                                field === "firstName"
                                  ? LEADS_TEXT.firstName2
                                  : LEADS_TEXT.lastName2
                              }
                            />
                          </Field>
                        ))}
                      <Field label={LEADS_TEXT.email}>
                        <input
                          className="ldm-input"
                          type="email"
                          value={draft.email || ""}
                          onChange={(e) => set("email", e.target.value)}
                          placeholder={LEADS_TEXT.sellerEmailCom}
                        />
                      </Field>
                      <Field label={LEADS_TEXT.phone}>
                        <input
                          className="ldm-input"
                          type="tel"
                          value={draft.phone || ""}
                          onChange={(e) =>
                            set("phone", formatPhone(e.target.value))
                          }
                          placeholder="555-000-0000"
                        />
                      </Field>
                      <Field label={LEADS_TEXT.phone2}>
                        <input
                          className="ldm-input"
                          type="tel"
                          value={draft.phone2 || ""}
                          onChange={(e) =>
                            set("phone2", formatPhone(e.target.value))
                          }
                          placeholder="555-000-0000"
                        />
                      </Field>
                    </div>
                  </div>

                  {isRental ? (
                    <div className="ldm-section">
                      <div className="ldm-section-label">
                        {LEADS_TEXT.rentalDetails}
                      </div>
                      <div className="ldm-grid">
                        <Field label={LEADS_TEXT.rent}>
                          <CurrencyInput
                            className="ldm-input"
                            value={draft.rent || ""}
                            onChange={(e) => set("rent", e.target.value)}
                            placeholder="$0"
                          />
                        </Field>
                        <Field label={LEADS_TEXT.occupied}>
                          <select
                            className="ldm-input"
                            value={draft.occupied || "No"}
                            onChange={(e) => set("occupied", e.target.value)}
                          >
                            <option value="No">{LEADS_TEXT.no}</option>
                            <option value="Yes">{LEADS_TEXT.yes}</option>
                          </select>
                        </Field>
                        <Field label={LEADS_TEXT.offerStatus}>
                          <select
                            className="ldm-input"
                            value={draft.offerStatus || "Not Sent"}
                            onChange={(e) => set("offerStatus", e.target.value)}
                          >
                            <option value="Not Sent">
                              {LEADS_TEXT.notSent}
                            </option>
                            <option value="Offer Sent">
                              {LEADS_TEXT.offerSent}
                            </option>
                          </select>
                        </Field>
                        {draft.offerStatus !== "Not Sent" && (
                          <>
                            <Field label={LEADS_TEXT.offerPrice}>
                              <CurrencyInput
                                className="ldm-input"
                                value={draft.offerPrice || ""}
                                onChange={(e) =>
                                  set("offerPrice", e.target.value)
                                }
                                placeholder="$0"
                              />
                            </Field>
                            <Field label={LEADS_TEXT.accepted}>
                              <select
                                className="ldm-input"
                                value={draft.sellerAccepted || "No"}
                                onChange={(e) =>
                                  set("sellerAccepted", e.target.value)
                                }
                              >
                                <option value="No">{LEADS_TEXT.no}</option>
                                <option value="Waiting">
                                  {LEADS_TEXT.waiting}
                                </option>
                                <option value="Yes">{LEADS_TEXT.yes}</option>
                              </select>
                            </Field>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {hasSellerSection && (
                        <div className="ldm-section">
                          <div className="ldm-section-label">
                            {LEADS_TEXT.seller}
                          </div>
                          <div className="ldm-grid">
                            {["firstName", "lastName"].map((field) => (
                              <Field
                                key={field}
                                label={
                                  field === "firstName"
                                    ? LEADS_TEXT.firstName
                                    : LEADS_TEXT.lastName
                                }
                              >
                                <input
                                  className="ldm-input"
                                  value={draft[field] || ""}
                                  onChange={(e) =>
                                    set(
                                      field,
                                      e.target.value.replace(
                                        /[^a-zA-Z\s'.]/g,
                                        "",
                                      ),
                                    )
                                  }
                                  placeholder={
                                    field === "firstName"
                                      ? LEADS_TEXT.firstName2
                                      : LEADS_TEXT.lastName2
                                  }
                                />
                              </Field>
                            ))}
                            {hasSellerSection && (
                              <Field label={LEADS_TEXT.arv}>
                                <CurrencyInput
                                  className="ldm-input"
                                  value={draft.arv || ""}
                                  onChange={(e) =>
                                    set("arv", fmtCurrencyInput(e.target.value))
                                  }
                                  placeholder="$0"
                                />
                              </Field>
                            )}
                            <Field label={LEADS_TEXT.lotSize}>
                              <input
                                className="ldm-input"
                                value={draft.lotSize || ""}
                                onChange={(e) => set("lotSize", e.target.value)}
                                placeholder={LEADS_TEXT.sqFtOrAcresEG}
                              />
                            </Field>
                            <SellerDetailsFields
                              values={draft}
                              onChange={set}
                              Field={Field}
                              inputClassName="ldm-input"
                            />
                          </div>
                        </div>
                      )}

                      {!isPpc && (
                        <div className="ldm-section">
                          <div className="ldm-section-label">
                            {LEADS_TEXT.followUp}
                          </div>
                          <div className="ldm-grid">
                            <Field label={LEADS_TEXT.followUpDate}>
                              <input
                                className="ldm-input"
                                type="date"
                                value={draft.followUpDate || ""}
                                min={today}
                                onChange={(e) =>
                                  set("followUpDate", e.target.value)
                                }
                              />
                            </Field>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </LeadMainPhotoRow>

              <ExtraDetails fields={draft.extraFields} />

              {!isNewProperty && (
                <DoNotCallSection lead={lead} currentUserId={currentUserId} />
              )}

              <div className="ldm-section">
                <div className="ldm-section-label ldm-notes-label">
                  {LEADS_TEXT.notes}
                  <span className="section-label-tools">
                    <SpeakButton
                      text={draft.notes}
                      label={LEADS_TEXT.readTheNotesAloud}
                    />
                    {hasFormatted && (
                      <button
                        type="button"
                        className="ldm-notes-toggle"
                        onClick={() => setEditingNotes((v) => !v)}
                      >
                        {editingNotes
                          ? LEADS_TEXT.showFormatted
                          : LEADS_TEXT.editNotes}
                      </button>
                    )}
                  </span>
                </div>
                {showNotesView ? (
                  <CompsNoteView
                    notes={draft.notes}
                    record={draft}
                    className="ldm-notes-view"
                  />
                ) : (
                  <textarea
                    className="ldm-notes"
                    value={draft.notes || ""}
                    onChange={(e) => set("notes", e.target.value)}
                    placeholder={LEADS_TEXT.addNotesAboutThisLead}
                    rows={hasFormatted ? 12 : 5}
                  />
                )}
              </div>

              {!isNewProperty && (
                <MuseAnalysisSection
                  recordId={lead?.id}
                  record={lead}
                  kind="lead"
                  userId={currentUserId}
                />
              )}
            </>
          )}
        </div>
      </Modal>
      <LeadRunCompsModal
        compsState={compsState}
        address={draft.address}
        lotSize={draft.lotSize}
        // PPC leads have no ARV field to fill.
        onApplyArv={isPpc ? undefined : handleApplyArv}
      />
      <MuseAnalysisModal
        isOpen={museOpen}
        onClose={() => setMuseOpen(false)}
        record={lead}
        kind="lead"
        userId={currentUserId}
      />
      {analyzeOpen && (
        <DealAnalysisModal
          isOpen
          onClose={() => setAnalyzeOpen(false)}
          item={draft}
          address={draft.address}
          photoStore={photoStore}
          ownerId={lead?.id}
          photos={draft.photos}
        />
      )}
    </>
  );
}

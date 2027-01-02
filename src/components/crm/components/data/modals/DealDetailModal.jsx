import { useState, useEffect, useMemo, useRef } from "react";
import {
  Archive,
  ArrowLeftRight,
  Calculator,
  ChartColumn,
  FileText,
  FileX,
  HousePlus,
  Loader2,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Modal from "../../../../modal/Modal";
import { Badge } from "../../../../elements/elements";
import { STATE_OPTIONS } from "../../../../../constants/stateOptions";
import AddressAutocompleteInput from "../../../../elements/AddressAutocompleteInput";
import {
  dealLeadTab,
  joinName,
  LEAD_TAB_IDS,
  leadTabLabel,
  parseAddress,
  splitName,
} from "../../../../leads/leadUtils";
import MenuButton from "../../../../elements/MenuButton";
import {
  addressConflictMessage,
  findAddressConflict,
  sameAddress,
} from "../../../../leads/leadDuplicates";
import { formatPhone } from "../../../../../utils/utils";
import { useGenerateReport } from "../../../../dealAnalyzer/components/pdfExport/useGenerateReport";
import PdfReportPreviewModal from "../../../../dealAnalyzer/components/pdfExport/PdfReportPreviewModal";
import { DEFAULT_OFFER_OPTIONS } from "./WholesaleOfferPdfTemplate";
import OfferOptionsModal from "./OfferOptionsModal";
import { offerAgreement } from "./offerAgreementText";
import JvAgreementPdfTemplate from "./JvAgreementPdfTemplate";
import AssignmentPdfTemplate from "./AssignmentPdfTemplate";
import AssignmentOptionsModal from "./AssignmentOptionsModal";
import MutualReleasePdfTemplate from "./MutualReleasePdfTemplate";
import CancelDealOptionsModal from "./CancelDealOptionsModal";
import MuseAnalysisModal from "../../../../museAnalysis/MuseAnalysisModal";
import { useMuseAnalysis } from "../../../../museAnalysis/useMuseAnalysis";
import { museRecordIds } from "../../../../museAnalysis/museRecordIds";
import { museArv } from "../../../../museAnalysis/verdictAnswers";
import MuseAnalysisSection from "../../../../museAnalysis/MuseAnalysisSection";
import SpeakButton from "../../../../elements/SpeakButton";
import AnalyzeWithAiButton from "../../../../museAnalysis/AnalyzeWithAiButton";
import RunCompsModal from "../comps/RunCompsModal";
import DealAnalysisModal from "../../../../dealAnalyzer/components/quickAnalysis/DealAnalysisModal";
import ModalActions, { ActionButton } from "../../../../elements/ModalActions";
import CompsNoteView from "../comps/CompsNoteView";
import { withCompsNote } from "../comps/compsNote";
import { hasFormattedNotes } from "../comps/notesTable";
import PhotoGallery from "../../../../elements/photos/PhotoGallery";
import MainPhoto from "../../../../elements/photos/MainPhoto";
import ArvHighlight from "../../../../elements/ArvHighlight";
import { compsResultToSave } from "../../../../leads/comps/leadComps";
import { useLeadComps } from "../../../../leads/comps/useLeadComps";
import {
  HISTORY_TABS,
  LeadCompsTab,
  LeadCompsTabBar,
} from "../../../../leads/comps/LeadCompsTabs";
import { useUnreadCount } from "../../../../sms/unreadSmsContext";
import { dealPhones } from "../../../../../utils/dealDialShared";
import SmsChatPanel from "../../../../sms/SmsChatPanel";
import {
  LeadHistoryTab,
  useLeadHistory,
} from "../../../../propertyHistory/LeadHistoryTab";
import { historyToSave } from "../../../../propertyHistory/propertyHistory";
import {
  ExtraDetails,
  RedfinLink,
  TextLink,
  CopyButton,
  ZillowLink,
} from "../../../../leads/components/LeadTableCells";
import { LEAD_SOURCES } from "../../../../leads/leadsConfig";
import SellerDetailsFields, {
  OptionSelect,
} from "../../../../leads/components/SellerDetailsFields";
import { StreetViewButton } from "../../../../elements/StreetView";
import {
  getSuggestedWholesaleMao,
  getContractVersions,
  DEAL_TYPES,
  ASSIGNED_PRICE_ERROR,
  isAssignedPriceTooLow,
  DEAL_LEAD_DETAILS,
  dealLeadDetail,
} from "../../crmConfig";
import CurrencyInput from "../../../../elements/CurrencyInput";
import Spinner from "../../../../elements/Spinner";
import { CRM_TEXT } from "../../../../../constants/strings";

function formatFullAddress(deal) {
  const stateZip = [deal?.state, deal?.zipCode].filter(Boolean).join(" ");
  return [deal?.address, deal?.city, stateZip].filter(Boolean).join(", ");
}

const PROPERTY_TYPES = ["Single Family", "Multi Family", "Land"];
const OFFER_STATUSES = ["Not Sent", "Offer Sent", "Offer Withdrawn"];
const YES_NO = ["No", "Yes"];
const ACCEPTED_OPTS = ["No", "Waiting", "Yes"];

const CURRENCY_FIELDS = [
  "arv",
  "listedPrice",
  "rehabCost",
  "additionalRehabCost",
  "desiredProfit",
  "mao",
  "contractPrice",
  "assignedPrice",
  "jvSplit",
  "rent",
];

function fmtCurrency(raw) {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  return "$" + parseInt(digits, 10).toLocaleString("en-US");
}

function parseCurrency(val) {
  return parseInt(String(val ?? "").replace(/[^0-9]/g, ""), 10) || 0;
}

// Deals added from leads before the seller name fields existed only have
// the name in their notes, as a "Seller: Jane Doe" line.
function sellerNameFromNotes(notes) {
  const match = String(notes || "").match(/^Seller:\s*(.+)$/m);
  return splitName(match ? match[1] : "");
}

function initDraft(deal) {
  const d = { ...deal };
  if (!d.sellerFirstName && !d.sellerLastName) {
    const { firstName, lastName } = sellerNameFromNotes(d.notes);
    d.sellerFirstName = firstName;
    d.sellerLastName = lastName;
  }
  DEAL_LEAD_DETAILS.forEach((field) => {
    d[field] = dealLeadDetail(d, field);
  });
  // The comps and history of the lead a deal was made from show on the
  // deal until it has its own.
  if (!d.compsResult && d.fromLead?.compsResult) {
    d.compsResult = d.fromLead.compsResult;
  }
  if (!d.propertyHistory && d.fromLead?.propertyHistory) {
    d.propertyHistory = d.fromLead.propertyHistory;
  }
  // Phones past the first; older deals may have a second on their lead.
  if (!Array.isArray(d.sellerPhones)) {
    d.sellerPhones = d.fromLead?.phone2 ? [d.fromLead.phone2] : [];
  }
  // Emails past the first.
  if (!Array.isArray(d.sellerEmails)) d.sellerEmails = [];
  CURRENCY_FIELDS.forEach((f) => {
    d[f] = d[f] ? fmtCurrency(String(d[f])) : "";
  });
  // A saved MAO is kept as it is (it may have been typed in); without one,
  // the MAO as the form will calculate it.
  if (!d.mao && parseCurrency(d.arv) > 0) {
    const mao = getSuggestedWholesaleMao(d);
    d.mao = mao > 0 ? fmtCurrency(String(mao)) : "";
  }
  return d;
}

function maoInputsKey(d) {
  return JSON.stringify([
    d.arv,
    d.rehabCost,
    d.additionalRehabCost,
    d.desiredProfit,
    d.buyersProfit,
  ]);
}

// A field's value for comparing the form with the saved deal: blank and
// missing are the same, and blank extra phones and emails aren't saved.
function comparable(key, value) {
  if (key === "sellerPhones" || key === "sellerEmails")
    return (value || []).map((v) => v.trim()).filter(Boolean);
  return value ?? "";
}

// Whether the form differs from the deal as it was opened. Photos save on
// their own, so they don't count.
function isDraftChanged(draft, saved) {
  return Object.keys({ ...draft, ...saved }).some((key) => {
    if (key === "photos") return false;
    const a = comparable(key, draft[key]);
    const b = comparable(key, saved[key]);
    return a !== b && JSON.stringify(a) !== JSON.stringify(b);
  });
}

function Section({ title, children }) {
  return (
    <div className="ddm-section">
      <div className="ddm-section-label">{title}</div>
      <div className="ddm-edit-grid">{children}</div>
    </div>
  );
}

function Field({ label, action, children, wide, span2 }) {
  const widthClass = wide
    ? " ddm-edit-field-wide"
    : span2
      ? " ddm-edit-field-span2"
      : "";
  return (
    <div className={`ddm-edit-field${widthClass}`}>
      <span className="ddm-edit-label">
        {label}
        {action && <span className="leads-field-action">{action}</span>}
      </span>
      {children}
    </div>
  );
}

// A small link beside a field's label that generates a document.
function DocLink({ onClick, busy, children }) {
  return (
    <button
      type="button"
      className="leads-mls-link ddm-doc-link"
      onClick={onClick}
      disabled={busy}
    >
      {busy ? (
        <Spinner size={12} decorative className="spinner--current" />
      ) : (
        <FileText size={12} />
      )}
      {busy ? CRM_TEXT.generating : children}
    </button>
  );
}

function DealDetailModal({
  isOpen,
  onClose,
  deal,
  updateDealPatch,
  deleteDeal,
  convertDealToRental,
  moveDealToLeads,
  onAddPropertyForSeller,
  sellerProperties = [],
  onSwitchProperty,
  openContract,
  handleContractUpload,
  handleDeleteContractVersion,
  uploadingDealId,
  onReactivate,
  onMakeInactive,
  // Moves the deal to (true) or out of (false) the Potential Deals tab.
  onSetPotential,
  photoStore,
  currentUserId,
  existingDeals = [],
  existingLeads = [],
}) {
  const [draft, setDraft] = useState({});
  // The Deal Analyzer window, with the deal's numbers filled in.
  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [museOpen, setMuseOpen] = useState(false);
  // The form as the deal was opened (or last saved), for Save Changes.
  const [savedDraft, setSavedDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [offerOptions, setOfferOptions] = useState(DEFAULT_OFFER_OPTIONS);
  const {
    printRef: offerRef,
    exporting: exportingOffer,
    handleGenerateReport: handleGenerateOffer,
    previewImage: offerPreviewImage,
    closePreview: closeOfferPreview,
    downloadReport: downloadOffer,
  } = useGenerateReport(offerAgreement(offerOptions).fileName);
  // The residential, business or multifamily agreement, as chosen.
  const OfferTemplate = offerAgreement(offerOptions).template;
  const {
    printRef: jvRef,
    exporting: exportingJv,
    handleGenerateReport: handleGenerateJv,
    previewImage: jvPreviewImage,
    closePreview: closeJvPreview,
    downloadReport: downloadJv,
  } = useGenerateReport("jv-agreement");
  const {
    printRef: assignmentRef,
    exporting: exportingAssignment,
    handleGenerateReport: handleGenerateAssignment,
    previewImage: assignmentPreviewImage,
    closePreview: closeAssignmentPreview,
    downloadReport: downloadAssignment,
  } = useGenerateReport("assignment-of-contract");
  const {
    printRef: releaseRef,
    exporting: exportingRelease,
    handleGenerateReport: handleGenerateRelease,
    previewImage: releasePreviewImage,
    closePreview: closeReleasePreview,
    downloadReport: downloadRelease,
  } = useGenerateReport("mutual-release-and-cancellation");
  // Cancel Deal: its window, and the details the release is generated with.
  const [cancelOptionsOpen, setCancelOptionsOpen] = useState(false);
  const [releaseOptions, setReleaseOptions] = useState(null);
  const [offerOptionsOpen, setOfferOptionsOpen] = useState(false);
  const [assignmentOptionsOpen, setAssignmentOptionsOpen] = useState(false);
  const [assignmentInspection, setAssignmentInspection] = useState(0);
  const [assignmentClosingDate, setAssignmentClosingDate] = useState("");
  const [assignmentEmd, setAssignmentEmd] = useState("");
  const [assignmentRep, setAssignmentRep] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  // The notes Run comps is saving: when the deal comes back with exactly
  // these notes, only the notes are taken in, so unsaved edits survive.
  const pendingCompsNotes = useRef(null);
  const prevDeal = useRef(null);
  // The MAO inputs the MAO was last worked out from, so it's only
  // recalculated when one of them changes, not when a deal opens.
  const maoInputs = useRef(null);

  // The Comps, Price History and Property History tabs, as in the lead
  // window. They read the deal with its full address; `dealForTabs` only
  // changes when another deal opens, so saving photos or comps doesn't
  // switch tabs.
  const withFullAddress = (d) => ({ ...d, address: formatFullAddress(d) });
  const dealForTabs = useMemo(
    () => (deal ? withFullAddress(initDraft(deal)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deal?.id],
  );
  const tabsDraft = withFullAddress(draft);
  const messagePhones = [
    ...dealPhones(draft),
    draft.phone,
    draft.phone2,
    ...(Array.isArray(draft.phones) ? draft.phones : []),
  ];
  const unreadMessages = useUnreadCount(messagePhones);
  const compsState = useLeadComps({
    lead: dealForTabs,
    draft: tabsDraft,
    setDraft,
    enabled:
      Boolean(deal) &&
      (draft.dealType || deal?.dealType || "Wholesale") !== "Potential Rental",
  });
  // A history looked up on opening saves to the deal straight away.
  // Its ARV shows until there's one entered or from comps.
  const { lastDone: aiAnalysis } = useMuseAnalysis(museRecordIds(deal));
  const historyState = useLeadHistory({
    lead: dealForTabs,
    draft: tabsDraft,
    setDraft,
    onLoaded: (_, propertyHistory) =>
      updateDealPatch(deal.id, { propertyHistory }),
  });

  // Run comps saves its note (in place of any earlier comps note, keeping
  // notes typed but not yet saved), its result and the history it read to
  // the deal straight away, then shows the Comps tab.
  async function handleSaveCompsNote(note, result) {
    const notes = withCompsNote(draft.notes, note);
    const patch = {
      notes,
      ...(result ? { compsResult: compsResultToSave(result) } : {}),
      ...(result?.history
        ? { propertyHistory: historyToSave(result.history) }
        : {}),
    };
    pendingCompsNotes.current = notes;
    await updateDealPatch(deal.id, patch);
    setDraft((prev) => ({ ...prev, ...patch }));
    compsState.setTab("comps");
  }

  function handleApplyComps({ arv, squareFootage, lotSqft, isLot }) {
    if (isLot) set("propertyType", "Land");
    if (arv > 0) set("arv", String(Math.round(arv)));
    if (squareFootage > 0) set("squareFootage", String(squareFootage));
    if (lotSqft > 0 && !draft.lotSize) set("lotSize", String(lotSqft));
  }

  // The options are committed together with the print template's mount, so
  // the template renders with what was just chosen.
  // The seller name typed there is written back to the deal's name fields,
  // so Save Changes keeps it.
  function handleOfferOptionsSubmit({ sellerName, ...options }) {
    const { firstName, lastName } = splitName(sellerName);
    setDraft((prev) => ({
      ...prev,
      sellerFirstName: firstName,
      sellerLastName: lastName,
    }));
    setOfferOptions(options);
    setOfferOptionsOpen(false);
    handleGenerateOffer();
  }

  // Like the offer options: the choice is committed together with the
  // print template's mount.
  function handleAssignmentOptionsSubmit({
    inspectionDays,
    closingDate,
    emdAmount,
    assigneeRep,
  }) {
    setAssignmentInspection(inspectionDays);
    setAssignmentRep(assigneeRep);
    setAssignmentClosingDate(closingDate);
    setAssignmentEmd(emdAmount);
    setAssignmentOptionsOpen(false);
    handleGenerateAssignment();
  }

  // Like the offer options: the details are committed together with the
  // print template's mount, and the seller name typed there is written back
  // to the deal's name fields.
  function handleCancelOptionsSubmit({ sellerName, ...options }) {
    const { firstName, lastName } = splitName(sellerName);
    setDraft((prev) => ({
      ...prev,
      sellerFirstName: firstName,
      sellerLastName: lastName,
    }));
    setReleaseOptions({ sellerName, ...options });
    setCancelOptionsOpen(false);
    handleGenerateRelease();
  }

  useEffect(() => {
    if (!deal) return;
    // Photos, a looked-up history and an AI analysis's ARV save on their own,
    // so a deal update
    // that only changes them leaves unsaved edits alone.
    const previous = prevDeal.current;
    prevDeal.current = deal;
    const takeIn = (keys) => {
      const fields = Object.fromEntries(keys.map((key) => [key, deal[key]]));
      setDraft((prev) => ({ ...prev, ...fields }));
      setSavedDraft((prev) => ({ ...prev, ...fields }));
    };
    // The new ARV and MAO show, unless one was typed in and isn't saved yet.
    const takeInArv = (before, now) => {
      setSavedDraft((prev) => ({ ...prev, arv: now.arv, mao: now.mao }));
      if (draft.arv !== before.arv) return;
      const next = { ...draft, arv: now.arv };
      // With the MAO untouched, the saved one stands; else it's worked out
      // again from the form.
      if (draft.mao === before.mao) {
        next.mao = now.mao;
        maoInputs.current = maoInputsKey(next);
      }
      setDraft((prev) => ({ ...prev, arv: next.arv, mao: next.mao }));
    };
    const onlySavedOnTheirOwn =
      previous?.id === deal.id &&
      Object.keys({ ...previous, ...deal }).every(
        (key) =>
          key === "photos" ||
          key === "propertyHistory" ||
          key === "arv" ||
          key === "mao" ||
          previous[key] === deal[key],
      );
    if (onlySavedOnTheirOwn) {
      if (previous.propertyHistory !== deal.propertyHistory) {
        takeIn(["propertyHistory"]);
      }
      if (previous.arv !== deal.arv || previous.mao !== deal.mao) {
        takeInArv(initDraft(previous), initDraft(deal));
      }
      return;
    }
    const isCompsNoteUpdate =
      pendingCompsNotes.current !== null &&
      deal.notes === pendingCompsNotes.current;
    pendingCompsNotes.current = null;
    if (isCompsNoteUpdate) {
      takeIn(
        ["notes", "compsResult", "propertyHistory"].filter(
          (key) => deal[key] !== undefined,
        ),
      );
      return;
    }
    const initial = initDraft(deal);
    maoInputs.current = maoInputsKey(initial);
    setDraft(initial);
    setSavedDraft(initial);
    if (previous?.id !== deal.id) setEditingNotes(false);
  }, [deal]);

  // Auto-calculate MAO when inputs change (mirrors the add-form formula)
  useEffect(() => {
    // Not until the form holds this deal.
    if (!deal || draft.id !== deal.id) return;
    const key = maoInputsKey(draft);
    if (maoInputs.current === null || maoInputs.current === key) {
      maoInputs.current = key;
      return;
    }
    maoInputs.current = key;
    const arv = parseCurrency(draft.arv);
    if (arv <= 0) return;
    const mao = getSuggestedWholesaleMao(draft);
    setDraft((prev) => ({
      ...prev,
      mao: mao > 0 ? fmtCurrency(String(mao)) : "",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    draft.arv,
    draft.rehabCost,
    draft.additionalRehabCost,
    draft.desiredProfit,
    draft.buyersProfit,
  ]);

  if (!deal) return null;

  // Photos save on their own, straight away.
  const savePhotos = (photos) => updateDealPatch(deal.id, { photos });
  // The main photo frame shows whenever photos are on (empty until one is
  // added), so the layout stays the same.
  const hasMainPhoto = Boolean(photoStore);
  // The latest comps run, for the big ARV.
  const dealComps = compsState.comps;
  const activeTab = compsState.tab;
  const hasArv = compsState.enabled || parseCurrency(draft.arv) > 0;
  const hasSide = hasMainPhoto || hasArv;
  const offerSent = (draft.offerStatus || "Not Sent") === "Offer Sent";
  const locked = offerSent && (draft.sellerAccepted || "No") === "No";
  // A cancellation only makes sense once there's a contract: the offer went
  // out and the seller accepted it.
  const canCancel = offerSent && draft.sellerAccepted === "Yes";
  // Notes with a comps note or a Question / Answer table in them show laid
  // out until "Edit notes"
  // (always laid out while the deal is locked).
  const hasFormatted = hasFormattedNotes(draft.notes);
  const showNotesView = hasFormatted && (locked || !editingNotes);
  const contractVersions = getContractVersions(deal);
  const latestContractVersion = contractVersions[0];
  const isRental = (draft.dealType || "Wholesale") === "Potential Rental";
  const hasSeller = Boolean(
    joinName(draft.sellerFirstName, draft.sellerLastName) ||
    draft.sellerPhone ||
    draft.sellerEmail,
  );
  const sellerPhones = draft.sellerPhones || [];
  const sellerEmails = draft.sellerEmails || [];
  // The message each seller phone's Text button writes.
  const hasChanges = isDraftChanged(draft, savedDraft);
  const assignedPriceTooLow = isAssignedPriceTooLow(
    parseCurrency(draft.contractPrice),
    parseCurrency(draft.assignedPrice),
  );

  async function handleDelete() {
    const deleted = await deleteDeal(deal.id);
    if (deleted) onClose();
  }

  // Unsaved edits are lost when another property's tab opens.
  function confirmLeaving() {
    return (
      !hasChanges || window.confirm(CRM_TEXT.discardTheChangesYouHaventSaved)
    );
  }

  // Opens a tab for another property this seller owns, in this window.
  function handleAddPropertyForSeller() {
    if (!confirmLeaving()) return;
    onAddPropertyForSeller(draft);
  }

  function switchProperty(property) {
    if (property.id === deal.id || !confirmLeaving()) return;
    onSwitchProperty(property);
  }

  async function handleMoveToLeads(tab) {
    if (await moveDealToLeads(deal, tab)) onClose();
  }

  // A Google suggestion: its street goes in Address, and its city, state
  // and ZIP in their own fields.
  function fillAddress({ street, city, state, zipCode, formatted }) {
    setDraft((prev) => ({
      ...prev,
      address: street || formatted || prev.address,
      ...(city ? { city } : {}),
      ...(state ? { state } : {}),
      ...(zipCode ? { zipCode } : {}),
    }));
  }

  // A full address typed or pasted in ("544 N 3rd St, Griffin, GA 30223")
  // is split the same way when the field is left.
  function splitTypedAddress(e) {
    const typed = String(e.target.value || "").trim();
    if (!typed.includes(",")) return;
    const { address, city, state, zipCode } = parseAddress(typed);
    if (!city && !state && !zipCode) return;
    fillAddress({ street: address, city, state, zipCode });
  }

  function set(field, value) {
    if (CURRENCY_FIELDS.includes(field)) {
      setDraft((prev) => ({ ...prev, [field]: fmtCurrency(value) }));
    } else if (
      field === "offerStatus" &&
      (value === "Not Sent" || value === "Offer Withdrawn")
    ) {
      setDraft((prev) => ({
        ...prev,
        offerStatus: value,
        sellerAccepted: "No",
      }));
    } else if (field === "offerStatus" && value === "Offer Sent") {
      setDraft((prev) => ({
        ...prev,
        offerStatus: value,
        ...((prev.sellerAccepted || "No") === "No"
          ? { sellerAccepted: "Waiting" }
          : {}),
      }));
    } else {
      setDraft((prev) => ({ ...prev, [field]: value }));
    }
  }

  async function handleSave() {
    if (deal.isNewProperty && !String(draft.address || "").trim()) {
      alert(CRM_TEXT.pleaseEnterTheNewPropertysAddress);
      return;
    }
    const closing = draft.closed === "Yes" && deal.closed !== "Yes";

    // A changed address can't be one already in the CRM or Leads.
    const newAddress = formatFullAddress(draft);
    if (!sameAddress(formatFullAddress(deal), newAddress)) {
      const conflict = findAddressConflict({
        address: newAddress,
        deals: existingDeals,
        leads: existingLeads,
        excludeId: deal.id,
      });
      if (conflict) {
        alert(addressConflictMessage(newAddress, conflict));
        return;
      }
    }

    if (!isRental && closing) {
      if (draft.sellerAccepted !== "Yes" || draft.assigned !== "Yes") {
        alert(CRM_TEXT.cannotCloseSellerMustHaveAccepted);
        return;
      }
    }

    const numeric = {};
    CURRENCY_FIELDS.forEach((f) => {
      numeric[f] = parseCurrency(draft[f]);
    });

    if (isAssignedPriceTooLow(numeric.contractPrice, numeric.assignedPrice)) {
      alert(ASSIGNED_PRICE_ERROR);
      return;
    }

    let closedDate = draft.closedDate || "";
    let closedInMonth = draft.closedInMonth || "";
    if (closing && !closedDate) {
      if (isRental) {
        alert(CRM_TEXT.pleaseSelectAClosedDateBefore);
        return;
      }
      const d = window.prompt(CRM_TEXT.enterTheCloseDateYyyyMm, "");
      if (!d) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
        alert(CRM_TEXT.pleaseEnterAValidCloseDate2);
        return;
      }
      closedDate = d;
      closedInMonth = d.slice(5, 7);
    }
    if (closing && closedDate) {
      closedInMonth = closedDate.slice(5, 7);
    }

    setSaving(true);
    try {
      if (isRental && closing) {
        await convertDealToRental({
          ...deal,
          ...draft,
          closedDate,
          closedInMonth,
        });
        onClose();
        return;
      }

      // Photos are saved as they're added; the draft's copy may be stale.
      const { id, photos, isNewProperty, ...rest } = draft;
      await updateDealPatch(deal.id, {
        ...rest,
        ...numeric,
        sellerPhones: (rest.sellerPhones || []).filter((p) => p.trim()),
        sellerEmails: (rest.sellerEmails || [])
          .map((e) => e.trim())
          .filter(Boolean),
        closedDate,
        closedInMonth,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  // The offer uses what's in the form right now, saved or not. Purchase
  // Price is the Contract Price, falling back to the MAO.
  const offerPurchasePrice =
    parseCurrency(draft.contractPrice) || parseCurrency(draft.mao);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <span className="ldm-title">
            <span className="ddm-title-row">
              <span>
                {formatFullAddress(draft) ||
                  formatFullAddress(deal) ||
                  CRM_TEXT.dealDetails}
              </span>
              <Badge value={draft.dealType || deal.dealType || "Wholesale"} />
            </span>
            {formatFullAddress(draft) && (
              <span className="ldm-title-links">
                <ZillowLink address={formatFullAddress(draft)} />
                <RedfinLink
                  address={formatFullAddress(draft)}
                  url={draft.compsResult?.listingUrls?.redfin}
                />
                <StreetViewButton address={formatFullAddress(draft)} />
              </span>
            )}
          </span>
        }
        className="deal-detail-modal"
        style={{ width: "min(1240px, 96vw)", maxWidth: "min(1240px, 96vw)" }}
        actions={
          <ModalActions
            start={
              <>
                {deleteDeal && (
                  <ActionButton
                    icon={Trash2}
                    label={CRM_TEXT.delete2}
                    tone="danger"
                    onClick={handleDelete}
                    disabled={saving}
                  />
                )}
                {moveDealToLeads && (
                  <MenuButton
                    className="action-btn action-btn--default"
                    label={
                      <>
                        <ArrowLeftRight size={14} aria-hidden="true" />
                        {CRM_TEXT.moveToLeads}
                      </>
                    }
                    placement="top"
                    disabled={saving}
                    title={CRM_TEXT.takeThisDealOffTheCrm}
                    items={LEAD_TAB_IDS.map((tab) => ({
                      id: tab,
                      label: leadTabLabel(tab),
                      hint:
                        tab === dealLeadTab(deal)
                          ? CRM_TEXT.cameFrom
                          : undefined,
                    }))}
                    onSelect={handleMoveToLeads}
                  />
                )}
                {onAddPropertyForSeller && !isRental && hasSeller && (
                  <ActionButton
                    icon={HousePlus}
                    label={CRM_TEXT.addProperty}
                    onClick={handleAddPropertyForSeller}
                    disabled={saving}
                    title={CRM_TEXT.addAnotherPropertyThisSellerOwns}
                  />
                )}
                <ActionButton
                  icon={Calculator}
                  label={CRM_TEXT.analyze}
                  onClick={() => setAnalyzeOpen(true)}
                  disabled={saving}
                  title={CRM_TEXT.wholesaleAndNovationNumbersFromThe}
                />
                {!isRental && deal?.id && (
                  <AnalyzeWithAiButton
                    record={deal}
                    kind="deal"
                    onClick={() => setMuseOpen(true)}
                    disabled={saving}
                  />
                )}
                {!isRental && (
                  <ActionButton
                    icon={ChartColumn}
                    label={CRM_TEXT.runComps}
                    onClick={compsState.openRun}
                    disabled={saving || !formatFullAddress(draft)}
                    title={CRM_TEXT.museFindsComparableSalesAndThe}
                  />
                )}
                {!isRental && (
                  <ActionButton
                    icon={FileText}
                    busy={exportingOffer}
                    label={
                      exportingOffer
                        ? CRM_TEXT.generating
                        : CRM_TEXT.generateOffer
                    }
                    tone="accent"
                    onClick={() => setOfferOptionsOpen(true)}
                    disabled={saving || exportingOffer}
                  />
                )}
                {!isRental && (
                  <ActionButton
                    icon={FileX}
                    busy={exportingRelease}
                    label={
                      exportingRelease
                        ? CRM_TEXT.generating
                        : CRM_TEXT.sendCancellation
                    }
                    onClick={() => setCancelOptionsOpen(true)}
                    disabled={saving || exportingRelease || !canCancel}
                    title={
                      canCancel
                        ? CRM_TEXT.generateTheMutualReleaseCancellationAgreement
                        : CRM_TEXT.availableOnceTheOfferIsSent
                    }
                  />
                )}
                {onSetPotential && (
                  <ActionButton
                    icon={deal.potential ? RotateCcw : Star}
                    label={
                      deal.potential
                        ? CRM_TEXT.moveToActive
                        : CRM_TEXT.addToPotential
                    }
                    onClick={() => onSetPotential(!deal.potential)}
                    disabled={saving || hasChanges}
                    title={
                      hasChanges
                        ? CRM_TEXT.saveYourChangesFirst
                        : deal.potential
                          ? CRM_TEXT.movesThisSellersPotentialDealsBack
                          : CRM_TEXT.movesThisSellersActiveDealsTo
                    }
                  />
                )}
                {onMakeInactive && (
                  <ActionButton
                    icon={Archive}
                    label={CRM_TEXT.makeInactive}
                    onClick={onMakeInactive}
                    disabled={saving}
                  />
                )}
                {onReactivate && (
                  <ActionButton
                    icon={RotateCcw}
                    label={CRM_TEXT.makeActive}
                    onClick={onReactivate}
                    disabled={saving}
                  />
                )}
              </>
            }
            end={
              <>
                <ActionButton
                  label={CRM_TEXT.cancel}
                  onClick={onClose}
                  disabled={saving}
                />
                <ActionButton
                  busy={saving}
                  label={saving ? CRM_TEXT.saving : CRM_TEXT.saveChanges}
                  tone="primary"
                  onClick={handleSave}
                  disabled={saving || !hasChanges}
                />
              </>
            }
          />
        }
      >
        <div className="ddm-body">
          {sellerProperties.length > 1 && (
            <div
              className="ldm-property-tabs"
              role="tablist"
              aria-label={CRM_TEXT.thisSellersProperties}
            >
              {sellerProperties.map((property) => (
                <button
                  key={property.id}
                  type="button"
                  role="tab"
                  aria-selected={property.id === deal.id}
                  className={`ldm-property-tab${property.id === deal.id ? " is-active" : ""}`}
                  onClick={() => switchProperty(property)}
                  disabled={saving}
                >
                  {String(property.address || "").split(",")[0] ||
                    CRM_TEXT.newProperty}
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
                label: CRM_TEXT.messages,
                count: unreadMessages || undefined,
              },
            ]}
          />

          {activeTab === "messages" && (
            <SmsChatPanel
              phones={messagePhones}
              userId={currentUserId}
              recordType="deal"
              recordId={deal?.id || ""}
              address={tabsDraft.address || ""}
              contactName={
                tabsDraft.sellerName ||
                [
                  tabsDraft.sellerFirstName || tabsDraft.firstName,
                  tabsDraft.sellerLastName || tabsDraft.lastName,
                ]
                  .filter(Boolean)
                  .join(" ")
              }
            />
          )}

          {activeTab === "comps" && (
            <LeadCompsTab
              compsState={compsState}
              lead={tabsDraft}
              disabled={saving}
            />
          )}

          {(activeTab === "price-history" ||
            activeTab === "property-history") && (
            <LeadHistoryTab
              view={activeTab === "price-history" ? "price" : "property"}
              historyState={historyState}
              address={tabsDraft.address}
              disabled={saving}
            />
          )}

          {activeTab === "details" && (
            <>
              {locked && (
                <div className="ddm-locked-notice">
                  {CRM_TEXT.offerSentButSellerHasNot}
                </div>
              )}

              {/* The main photo, large, beside the property details. */}
              <div className={`main-photo-row${hasSide ? " has-photo" : ""}`}>
                {hasSide && (
                  <div className="main-photo-side">
                    {hasMainPhoto && (
                      <MainPhoto
                        ownerId={deal.id}
                        photos={deal.photos}
                        photoStore={photoStore}
                        onChange={savePhotos}
                        address={formatFullAddress(deal)}
                        listingPhotoUrl={deal.compsResult?.photoUrl}
                        currentUserId={currentUserId}
                      />
                    )}
                    {hasArv && (
                      <ArvHighlight
                        arv={parseCurrency(draft.arv)}
                        compsArv={dealComps?.arv}
                        compsDate={dealComps?.date}
                        lot={dealComps?.lot}
                        aiArv={museArv(aiAnalysis)}
                      />
                    )}
                  </div>
                )}
                <Section title={CRM_TEXT.property}>
                  <Field label={CRM_TEXT.dealType}>
                    <select
                      disabled={locked}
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
                  <Field label={CRM_TEXT.address} span2>
                    <AddressAutocompleteInput
                      disabled={locked}
                      value={draft.address || ""}
                      onChange={(address) => set("address", address)}
                      onSelect={fillAddress}
                      onBlur={splitTypedAddress}
                      placeholder={CRM_TEXT.streetAddress}
                    />
                  </Field>
                  <Field label={CRM_TEXT.city}>
                    <input
                      disabled={locked}
                      value={draft.city || ""}
                      onChange={(e) => set("city", e.target.value)}
                      placeholder={CRM_TEXT.city}
                    />
                  </Field>
                  <Field label={CRM_TEXT.state}>
                    <select
                      disabled={locked}
                      value={draft.state || ""}
                      onChange={(e) => set("state", e.target.value)}
                    >
                      {STATE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={CRM_TEXT.zipCode}>
                    <input
                      disabled={locked}
                      value={draft.zipCode || ""}
                      onChange={(e) => set("zipCode", e.target.value)}
                      placeholder={CRM_TEXT.zipCode2}
                    />
                  </Field>
                  <Field label={CRM_TEXT.propertyType}>
                    <select
                      disabled={locked}
                      value={draft.propertyType || "Single Family"}
                      onChange={(e) => set("propertyType", e.target.value)}
                    >
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Lead Temperature">
                    <select
                      disabled={locked}
                      value={draft.leadTemperature || "Cold"}
                      onChange={(e) => set("leadTemperature", e.target.value)}
                    >
                      <option value="Cold">Cold</option>
                      <option value="Warm">Warm</option>
                      <option value="Hot">Hot</option>
                    </select>
                  </Field>
                  <Field label={CRM_TEXT.sqFt3}>
                    <input
                      disabled={locked}
                      type="number"
                      value={draft.squareFootage || ""}
                      onChange={(e) => set("squareFootage", e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.lotSize}>
                    <input
                      disabled={locked}
                      value={draft.lotSize || ""}
                      onChange={(e) => set("lotSize", e.target.value)}
                      placeholder={CRM_TEXT.sqFtOrAcresEG}
                    />
                  </Field>
                  <Field label={CRM_TEXT.source}>
                    <OptionSelect
                      disabled={locked}
                      value={draft.source}
                      onChange={(v) => set("source", v)}
                      options={LEAD_SOURCES}
                    />
                  </Field>
                  {!isRental && (
                    <>
                      <Field label={CRM_TEXT.sellerFirstName}>
                        <input
                          disabled={locked}
                          value={draft.sellerFirstName || ""}
                          onChange={(e) =>
                            set("sellerFirstName", e.target.value)
                          }
                          placeholder={CRM_TEXT.firstName2}
                        />
                      </Field>
                      <Field label={CRM_TEXT.sellerLastName}>
                        <input
                          disabled={locked}
                          value={draft.sellerLastName || ""}
                          onChange={(e) =>
                            set("sellerLastName", e.target.value)
                          }
                          placeholder={CRM_TEXT.lastName2}
                        />
                      </Field>
                      <Field
                        label={CRM_TEXT.sellerPhone}
                        action={
                          <>
                            <TextLink phone={draft.sellerPhone} lead={draft} />
                            {draft.sellerPhone && (
                              <CopyButton
                                text={draft.sellerPhone}
                                label={CRM_TEXT.copy(draft.sellerPhone)}
                              />
                            )}
                            {!locked && (
                              <button
                                type="button"
                                className="leads-mls-link ddm-doc-link"
                                onClick={() =>
                                  set("sellerPhones", [...sellerPhones, ""])
                                }
                              >
                                <Plus size={12} />
                                {CRM_TEXT.addPhone}
                              </button>
                            )}
                          </>
                        }
                      >
                        <input
                          disabled={locked}
                          type="tel"
                          value={draft.sellerPhone || ""}
                          onChange={(e) =>
                            set("sellerPhone", formatPhone(e.target.value))
                          }
                          placeholder="555-000-0000"
                        />
                      </Field>
                      {sellerPhones.map((phone, i) => (
                        <Field
                          key={i}
                          label={CRM_TEXT.sellerPhone2(i + 2)}
                          action={
                            <>
                              <TextLink phone={phone} lead={draft} />
                              {phone && (
                                <CopyButton
                                  text={phone}
                                  label={CRM_TEXT.copy(phone)}
                                />
                              )}
                              {!locked && (
                                <button
                                  type="button"
                                  className="leads-mls-link ddm-doc-link"
                                  onClick={() =>
                                    set(
                                      "sellerPhones",
                                      sellerPhones.filter((_, j) => j !== i),
                                    )
                                  }
                                >
                                  <X size={12} />
                                  {CRM_TEXT.remove}
                                </button>
                              )}
                            </>
                          }
                        >
                          <input
                            disabled={locked}
                            type="tel"
                            value={phone}
                            onChange={(e) =>
                              set(
                                "sellerPhones",
                                sellerPhones.map((p, j) =>
                                  j === i ? formatPhone(e.target.value) : p,
                                ),
                              )
                            }
                            placeholder="555-000-0000"
                          />
                        </Field>
                      ))}
                      <Field
                        label={CRM_TEXT.sellerEmail}
                        action={
                          !locked && (
                            <button
                              type="button"
                              className="leads-mls-link ddm-doc-link"
                              onClick={() =>
                                set("sellerEmails", [...sellerEmails, ""])
                              }
                            >
                              <Plus size={12} />
                              {CRM_TEXT.addEmail}
                            </button>
                          )
                        }
                      >
                        <input
                          disabled={locked}
                          type="email"
                          value={draft.sellerEmail || ""}
                          onChange={(e) => set("sellerEmail", e.target.value)}
                          onBlur={(e) =>
                            set("sellerEmail", e.target.value.trim())
                          }
                          placeholder={CRM_TEXT.sellerEmailCom}
                        />
                      </Field>
                      {sellerEmails.map((email, i) => (
                        <Field
                          key={i}
                          label={CRM_TEXT.sellerEmail2(i + 2)}
                          action={
                            !locked && (
                              <button
                                type="button"
                                className="leads-mls-link ddm-doc-link"
                                onClick={() =>
                                  set(
                                    "sellerEmails",
                                    sellerEmails.filter((_, j) => j !== i),
                                  )
                                }
                              >
                                <X size={12} />
                                {CRM_TEXT.remove}
                              </button>
                            )
                          }
                        >
                          <input
                            disabled={locked}
                            type="email"
                            value={email}
                            onChange={(e) =>
                              set(
                                "sellerEmails",
                                sellerEmails.map((v, j) =>
                                  j === i ? e.target.value : v,
                                ),
                              )
                            }
                            onBlur={(e) =>
                              set(
                                "sellerEmails",
                                sellerEmails.map((v, j) =>
                                  j === i ? e.target.value.trim() : v,
                                ),
                              )
                            }
                            placeholder={CRM_TEXT.sellerEmailCom}
                            aria-label={CRM_TEXT.sellerEmail2(i + 2)}
                          />
                        </Field>
                      ))}
                      <Field label={CRM_TEXT.onMarket}>
                        <select
                          disabled={locked}
                          value={draft.onMarket || "No"}
                          onChange={(e) => set("onMarket", e.target.value)}
                        >
                          {YES_NO.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </>
                  )}
                </Section>
              </div>

              {draft.onMarket === "Yes" && (
                <Section title={CRM_TEXT.listing}>
                  <Field label={CRM_TEXT.listedPrice}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.listedPrice || ""}
                      onChange={(e) => set("listedPrice", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.agentName}>
                    <input
                      disabled={locked}
                      value={draft.agentName || ""}
                      onChange={(e) => set("agentName", e.target.value)}
                      placeholder={CRM_TEXT.agentName2}
                    />
                  </Field>
                  <Field label={CRM_TEXT.agentPhone}>
                    <input
                      disabled={locked}
                      value={draft.agentPhone || ""}
                      onChange={(e) =>
                        set("agentPhone", formatPhone(e.target.value))
                      }
                      placeholder="555-000-0000"
                    />
                  </Field>
                  <Field label={CRM_TEXT.listingUrl} wide>
                    <input
                      disabled={locked}
                      type="url"
                      value={draft.listingUrl || ""}
                      onChange={(e) => set("listingUrl", e.target.value)}
                      placeholder={CRM_TEXT.https}
                    />
                  </Field>
                </Section>
              )}

              {isRental && (
                <Section title={CRM_TEXT.rentalDetails}>
                  <Field label={CRM_TEXT.rent}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.rent || ""}
                      onChange={(e) => set("rent", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.occupied}>
                    <select
                      disabled={locked}
                      value={draft.occupied || "No"}
                      onChange={(e) => set("occupied", e.target.value)}
                    >
                      {YES_NO.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                </Section>
              )}

              {!isRental && (
                <Section title={CRM_TEXT.sellerDetails}>
                  <SellerDetailsFields
                    values={draft}
                    onChange={set}
                    Field={Field}
                    disabled={locked}
                  />
                  <Field label={CRM_TEXT.followUpDate}>
                    <input
                      disabled={locked}
                      type="date"
                      value={draft.followUpDate || ""}
                      onChange={(e) => set("followUpDate", e.target.value)}
                    />
                  </Field>
                </Section>
              )}

              {/* Extra columns the lead was imported with. */}
              <ExtraDetails
                fields={deal.fromLead?.extraFields}
                className="ddm-section"
                labelClassName="ddm-section-label"
              />

              {!isRental && (
                <Section title={CRM_TEXT.dealNumbers}>
                  <Field label={CRM_TEXT.arv}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.arv || ""}
                      onChange={(e) => set("arv", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.rehabCost}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.rehabCost || ""}
                      onChange={(e) => set("rehabCost", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.additionalRehab}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.additionalRehabCost || ""}
                      onChange={(e) =>
                        set("additionalRehabCost", e.target.value)
                      }
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.buyersProfit}>
                    <input
                      disabled={locked}
                      inputMode="decimal"
                      value={draft.buyersProfit || ""}
                      onChange={(e) =>
                        set(
                          "buyersProfit",
                          e.target.value.replace(/[^0-9.]/g, ""),
                        )
                      }
                      onBlur={(e) =>
                        set(
                          "buyersProfit",
                          e.target.value.replace(/[^0-9.]/g, "")
                            ? `${e.target.value.replace(/[^0-9.]/g, "")}%`
                            : "",
                        )
                      }
                      placeholder="30%"
                    />
                  </Field>
                  <Field label={CRM_TEXT.desiredProfit}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.desiredProfit || ""}
                      onChange={(e) => set("desiredProfit", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                  <Field label={CRM_TEXT.maoAuto}>
                    <CurrencyInput
                      disabled={locked}
                      value={draft.mao || ""}
                      onChange={(e) => set("mao", e.target.value)}
                      placeholder="$0"
                      className="ddm-mao-input"
                    />
                  </Field>
                </Section>
              )}

              <Section title={CRM_TEXT.offerContract}>
                <Field label={CRM_TEXT.offerStatus}>
                  <select
                    disabled={locked}
                    value={draft.offerStatus || "Not Sent"}
                    onChange={(e) => set("offerStatus", e.target.value)}
                  >
                    {OFFER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={CRM_TEXT.offerDate}>
                  <input
                    disabled={locked}
                    type="date"
                    value={draft.offerDate || ""}
                    onChange={(e) => set("offerDate", e.target.value)}
                  />
                </Field>
                {offerSent && (
                  <Field
                    label={
                      isRental ? CRM_TEXT.accepted : CRM_TEXT.sellerAccepted
                    }
                  >
                    <select
                      value={draft.sellerAccepted || "No"}
                      onChange={(e) => set("sellerAccepted", e.target.value)}
                    >
                      {ACCEPTED_OPTS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {offerSent && (
                  <Field
                    label={
                      isRental ? CRM_TEXT.offerPrice : CRM_TEXT.contractPrice
                    }
                  >
                    <CurrencyInput
                      disabled={locked}
                      value={draft.contractPrice || ""}
                      onChange={(e) => set("contractPrice", e.target.value)}
                      placeholder="$0"
                    />
                  </Field>
                )}
                {openContract && handleContractUpload && (
                  <Field label={CRM_TEXT.contractFile}>
                    <div className="contract-actions">
                      <label
                        htmlFor={`contract-upload-modal-${deal.id}`}
                        className="secondary-btn contract-action-btn"
                        title={
                          uploadingDealId === deal.id
                            ? CRM_TEXT.uploading
                            : deal.closed === "Yes"
                              ? CRM_TEXT.thisDealIsClosedReopenIt
                              : latestContractVersion
                                ? CRM_TEXT.replaceUploadedContract
                                : CRM_TEXT.uploadContract
                        }
                        aria-label={
                          uploadingDealId === deal.id
                            ? CRM_TEXT.uploadingContract
                            : latestContractVersion
                              ? CRM_TEXT.replaceContractFor(deal.address)
                              : CRM_TEXT.uploadContractFor(deal.address)
                        }
                        aria-disabled={
                          deal.closed === "Yes" || uploadingDealId === deal.id
                        }
                        style={
                          deal.closed === "Yes" || uploadingDealId === deal.id
                            ? { opacity: 0.5 }
                            : undefined
                        }
                        onClick={(e) => {
                          if (deal.closed === "Yes") {
                            e.preventDefault();
                            alert(CRM_TEXT.thisDealIsClosedReopenIt2);
                          } else if (uploadingDealId === deal.id) {
                            e.preventDefault();
                          }
                        }}
                      >
                        {uploadingDealId === deal.id ? (
                          <Loader2 size={16} className="spin" />
                        ) : (
                          <Upload size={16} />
                        )}
                      </label>
                      <input
                        id={`contract-upload-modal-${deal.id}`}
                        className="contract-upload-input"
                        type="file"
                        multiple
                        accept="application/pdf,application/vnd.oasis.opendocument.text,application/vnd.oasis.opendocument.formula,.odt,.odf,image/*"
                        disabled={
                          deal.closed === "Yes" || uploadingDealId === deal.id
                        }
                        onChange={(event) => handleContractUpload(deal, event)}
                      />
                    </div>
                  </Field>
                )}
              </Section>

              {openContract && handleDeleteContractVersion && (
                <Section title={CRM_TEXT.documents}>
                  <div className="ddm-edit-field-wide">
                    {contractVersions.length > 0 ? (
                      <div className="ddm-documents-grid">
                        {contractVersions.map((version) => (
                          <div
                            key={version.id}
                            className="ddm-document-card"
                            onClick={() => openContract(deal, version.id)}
                          >
                            <FileText size={16} className="ddm-document-icon" />
                            <div className="ddm-document-copy">
                              <strong title={version.name}>
                                {version.name}
                              </strong>
                              <span>
                                {version.uploadedAt
                                  ? new Date(
                                      version.uploadedAt,
                                    ).toLocaleString()
                                  : CRM_TEXT.uploadedContract}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="ddm-document-delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteContractVersion(deal, version.id);
                              }}
                              aria-label={CRM_TEXT.delete(version.name)}
                              title={CRM_TEXT.delete(version.name)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="ddm-documents-empty">
                        {CRM_TEXT.noDocumentsUploadedYet}
                      </div>
                    )}
                  </div>
                </Section>
              )}

              {photoStore && (
                <Section title={CRM_TEXT.photos}>
                  <div className="ddm-edit-field-wide">
                    <PhotoGallery
                      ownerId={deal.id}
                      photos={deal.photos}
                      photoStore={photoStore}
                      currentUserId={currentUserId}
                      onChange={savePhotos}
                    />
                  </div>
                </Section>
              )}

              {isRental && (
                <Section title={CRM_TEXT.closing2}>
                  <Field label={CRM_TEXT.closed}>
                    <select
                      value={draft.closed || "No"}
                      onChange={(e) => set("closed", e.target.value)}
                    >
                      {YES_NO.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {draft.closed === "Yes" && (
                    <Field label={CRM_TEXT.closedDate}>
                      <input
                        type="date"
                        value={draft.closedDate || ""}
                        onChange={(e) => set("closedDate", e.target.value)}
                      />
                    </Field>
                  )}
                </Section>
              )}

              {!isRental && (
                <Section title={CRM_TEXT.assignmentClosing}>
                  <Field
                    label={CRM_TEXT.assigned}
                    action={
                      draft.assigned === "Yes" && (
                        <DocLink
                          onClick={() => setAssignmentOptionsOpen(true)}
                          busy={exportingAssignment}
                        >
                          {CRM_TEXT.createAssignment2}
                        </DocLink>
                      )
                    }
                  >
                    <select
                      disabled={locked}
                      value={draft.assigned || "No"}
                      onChange={(e) => set("assigned", e.target.value)}
                    >
                      {YES_NO.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label={CRM_TEXT.jvDeal}
                    action={
                      draft.jvDeal === "Yes" && (
                        <DocLink onClick={handleGenerateJv} busy={exportingJv}>
                          {CRM_TEXT.createJvAgreement}
                        </DocLink>
                      )
                    }
                  >
                    <select
                      disabled={locked}
                      value={draft.jvDeal || "No"}
                      onChange={(e) => set("jvDeal", e.target.value)}
                    >
                      {YES_NO.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={CRM_TEXT.closed}>
                    <select
                      disabled={locked}
                      value={draft.closed || "No"}
                      onChange={(e) => set("closed", e.target.value)}
                    >
                      {YES_NO.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {draft.assigned === "Yes" && (
                    <>
                      <Field label={CRM_TEXT.assignedPrice}>
                        <CurrencyInput
                          disabled={locked}
                          value={draft.assignedPrice || ""}
                          onChange={(e) => set("assignedPrice", e.target.value)}
                          placeholder="$0"
                        />
                        {assignedPriceTooLow && (
                          <span className="field-error">
                            {ASSIGNED_PRICE_ERROR}
                          </span>
                        )}
                      </Field>
                      <Field label={CRM_TEXT.buyerName2}>
                        <input
                          disabled={locked}
                          value={draft.buyerName || ""}
                          onChange={(e) => set("buyerName", e.target.value)}
                          placeholder={CRM_TEXT.buyerName3}
                        />
                      </Field>
                      <Field label={CRM_TEXT.buyerEmail}>
                        <input
                          disabled={locked}
                          type="email"
                          value={draft.buyerEmail || ""}
                          onChange={(e) => set("buyerEmail", e.target.value)}
                          placeholder={CRM_TEXT.buyerEmailCom}
                        />
                      </Field>
                    </>
                  )}
                  {draft.jvDeal === "Yes" && (
                    <>
                      <Field label={CRM_TEXT.partnerName}>
                        <input
                          disabled={locked}
                          value={draft.jvPartnerName || ""}
                          onChange={(e) => set("jvPartnerName", e.target.value)}
                          placeholder={CRM_TEXT.partnerName2}
                        />
                      </Field>
                      <Field label={CRM_TEXT.partnerEmail}>
                        <input
                          disabled={locked}
                          type="email"
                          value={draft.jvPartnerEmail || ""}
                          onChange={(e) =>
                            set("jvPartnerEmail", e.target.value)
                          }
                          placeholder={CRM_TEXT.partnerEmailCom}
                        />
                      </Field>
                      <Field label={CRM_TEXT.jvSplit}>
                        <CurrencyInput
                          disabled={locked}
                          value={draft.jvSplit || ""}
                          onChange={(e) => set("jvSplit", e.target.value)}
                          placeholder="$0"
                        />
                      </Field>
                    </>
                  )}
                  {draft.closed === "Yes" && (
                    <Field label={CRM_TEXT.closedDate}>
                      <input
                        disabled={locked}
                        type="date"
                        value={draft.closedDate || ""}
                        onChange={(e) => set("closedDate", e.target.value)}
                      />
                    </Field>
                  )}
                </Section>
              )}

              <div className="ddm-section">
                <div className="ddm-section-label ldm-notes-label">
                  {CRM_TEXT.notes}
                  <span className="section-label-tools">
                    <SpeakButton
                      text={draft.notes}
                      label={CRM_TEXT.readTheNotesAloud}
                    />
                    {hasFormatted && !locked && (
                      <button
                        type="button"
                        className="ldm-notes-toggle"
                        onClick={() => setEditingNotes((v) => !v)}
                      >
                        {editingNotes
                          ? CRM_TEXT.showFormatted
                          : CRM_TEXT.editNotes}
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
                    className="ddm-notes-input"
                    disabled={locked}
                    value={draft.notes || ""}
                    onChange={(e) => set("notes", e.target.value)}
                    placeholder={CRM_TEXT.addNotesAboutThisDeal}
                    rows={hasFormatted ? 12 : 5}
                  />
                )}
              </div>

              {!isRental && (
                <MuseAnalysisSection
                  recordId={museRecordIds(deal)}
                  record={deal}
                  kind="deal"
                  userId={currentUserId}
                  sectionClass="ddm-section"
                  labelClass="ddm-section-label"
                />
              )}
            </>
          )}
        </div>
      </Modal>

      {exportingOffer && (
        <OfferTemplate
          ref={offerRef}
          sellerName={joinName(draft.sellerFirstName, draft.sellerLastName)}
          propertyAddress={formatFullAddress(draft)}
          purchasePrice={offerPurchasePrice}
          {...offerOptions}
        />
      )}
      {exportingJv && (
        <JvAgreementPdfTemplate
          ref={jvRef}
          partnerName={draft.jvPartnerName?.trim() || ""}
          propertyAddress={formatFullAddress(draft)}
          contractPrice={parseCurrency(draft.contractPrice)}
          assignedPrice={parseCurrency(draft.assignedPrice)}
          jvSplit={parseCurrency(draft.jvSplit)}
        />
      )}
      {exportingAssignment && (
        <AssignmentPdfTemplate
          ref={assignmentRef}
          assigneeName={draft.buyerName?.trim() || ""}
          sellerName={joinName(draft.sellerFirstName, draft.sellerLastName)}
          propertyAddress={formatFullAddress(draft)}
          assignedPrice={parseCurrency(draft.assignedPrice)}
          originalAgreementDate={draft.offerDate}
          closingDate={assignmentClosingDate}
          depositAmount={assignmentEmd}
          assigneeRep={assignmentRep}
          inspectionDays={assignmentInspection}
        />
      )}
      {exportingRelease && releaseOptions && (
        <MutualReleasePdfTemplate
          ref={releaseRef}
          propertyAddress={formatFullAddress(draft)}
          {...releaseOptions}
        />
      )}
      <CancelDealOptionsModal
        isOpen={cancelOptionsOpen}
        onClose={() => setCancelOptionsOpen(false)}
        onGenerate={handleCancelOptionsSubmit}
        sellerName={joinName(draft.sellerFirstName, draft.sellerLastName)}
        agreementDate={draft.offerDate}
        emdAmount={offerOptions.emdAmount}
      />
      <AssignmentOptionsModal
        isOpen={assignmentOptionsOpen}
        onClose={() => setAssignmentOptionsOpen(false)}
        onGenerate={handleAssignmentOptionsSubmit}
        initialInspectionDays={assignmentInspection}
        initialClosingDate={assignmentClosingDate}
        initialEmdAmount={assignmentEmd}
        initialAssigneeRep={assignmentRep}
      />
      <OfferOptionsModal
        isOpen={offerOptionsOpen}
        onClose={() => setOfferOptionsOpen(false)}
        onGenerate={handleOfferOptionsSubmit}
        initialOptions={offerOptions}
        isCommercial={deal?.fromLead?.leadType === "commercial"}
        sellerName={joinName(draft.sellerFirstName, draft.sellerLastName)}
      />
      <MuseAnalysisModal
        isOpen={museOpen}
        onClose={() => setMuseOpen(false)}
        record={deal}
        kind="deal"
        userId={currentUserId}
      />
      {analyzeOpen && (
        <DealAnalysisModal
          isOpen
          onClose={() => setAnalyzeOpen(false)}
          item={draft}
          address={formatFullAddress(draft)}
          photoStore={photoStore}
          ownerId={deal.id}
          photos={deal.photos}
        />
      )}
      {compsState.runOpen && (
        <RunCompsModal
          address={formatFullAddress(draft)}
          lotSize={draft.lotSize}
          facts={{
            propertyType: draft.propertyType,
            squareFootage: draft.squareFootage,
          }}
          savedRequestId={compsState.museRequestId}
          onSaveNote={handleSaveCompsNote}
          onApply={handleApplyComps}
          onClose={compsState.closeRun}
        />
      )}
      <PdfReportPreviewModal
        previewImage={offerPreviewImage}
        title={offerAgreement(offerOptions).title}
        scroll
        onClose={closeOfferPreview}
        onDownload={downloadOffer}
      />
      <PdfReportPreviewModal
        previewImage={jvPreviewImage}
        title={CRM_TEXT.jvAgreement}
        scroll
        onClose={closeJvPreview}
        onDownload={downloadJv}
      />
      <PdfReportPreviewModal
        previewImage={assignmentPreviewImage}
        title={CRM_TEXT.assignmentOfContract2}
        scroll
        onClose={closeAssignmentPreview}
        onDownload={downloadAssignment}
      />
      <PdfReportPreviewModal
        previewImage={releasePreviewImage}
        title={CRM_TEXT.mutualReleaseCancellationAgreement}
        scroll
        onClose={closeReleasePreview}
        onDownload={downloadRelease}
      />
    </>
  );
}

export default DealDetailModal;

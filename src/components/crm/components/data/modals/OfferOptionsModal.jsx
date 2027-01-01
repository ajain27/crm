import { useEffect, useState } from "react";
import Modal from "../../../../modal/Modal";
import { DEFAULT_OFFER_OPTIONS } from "./WholesaleOfferPdfTemplate";
import { DEFAULT_COMMERCIAL_OPTIONS } from "./CommercialOfferPdfTemplate";
import CurrencyInput from "../../../../elements/CurrencyInput";
import ModalActions, { ActionButton } from "../../../../elements/ModalActions";
import { requestClauseDraft } from "../../../../../services/clauseService";
import { offerAgreementText } from "./offerAgreementText";
import { CRM_TEXT } from "../../../../../constants/strings";

const MAX_DAYS = 365;
const MAX_CLAUSE_LENGTH = 2000;

function digitsOnly(value) {
  return String(value ?? "").replace(/[^0-9]/g, "");
}

function toForm(options, sellerName, isCommercial) {
  const commercial = options.commercial ?? isCommercial;
  const timeline =
    commercial && options.commercial === undefined
      ? DEFAULT_COMMERCIAL_OPTIONS
      : options;
  return {
    sellerName: sellerName || "",
    commercial,
    commercialKind: options.commercialKind || "business",
    allowAssignment: options.allowAssignment,
    emdAmount: String(options.emdAmount),
    emdDays: String(options.emdDays ?? DEFAULT_OFFER_OPTIONS.emdDays),
    inspectionDays: String(timeline.inspectionDays),
    closingDays: String(
      timeline.closingDays ?? DEFAULT_OFFER_OPTIONS.closingDays,
    ),
    addClause: !!options.clauseText,
    clauseText: options.clauseText || "",
  };
}

// Asks whether it's a commercial deal and, if so, whether it's a business
// (the Commercial Purchase and Sale Agreement: lot and building only) or a
// multifamily property (the Multifamily Purchase and Sale Agreement: sold
// with its leases); both are always assignable. Then it asks the seller's
// name, the offer's assignment variant, EMD and when it's due,
// inspection period and closing timeline before the Purchase & Sale
// Agreement is generated. It also asks whether to add a clause: one typed
// in plain words is written up as contract language (by Claude, through
// the API) and added to the agreement as its last numbered section. If
// that fails, the clause can be added as typed instead.
// Opens with the deal's seller name and the last options used (or the
// defaults), so regenerating doesn't mean retyping them.
export default function OfferOptionsModal({
  isOpen,
  onClose,
  onGenerate,
  sellerName = "",
  initialOptions = DEFAULT_OFFER_OPTIONS,
  isCommercial = false,
}) {
  const [form, setForm] = useState(() =>
    toForm(initialOptions, sellerName, isCommercial),
  );
  const [drafting, setDrafting] = useState(false);
  const [clauseFailure, setClauseFailure] = useState("");
  // An empty clause is pointed out once Generate is pressed.
  const [clauseTouched, setClauseTouched] = useState(false);

  // Reset only when the window opens, so typing isn't overwritten.
  useEffect(() => {
    if (isOpen) {
      setForm(toForm(initialOptions, sellerName, isCommercial));
      setDrafting(false);
      setClauseFailure("");
      setClauseTouched(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const emdAmount = parseInt(form.emdAmount, 10) || 0;
  const inspectionDays = parseInt(form.inspectionDays, 10) || 0;
  const emdError = emdAmount > 0 ? "" : CRM_TEXT.enterAnEmdAmount;
  const emdDays = parseInt(form.emdDays, 10) || 0;
  // The EMD is due well inside the inspection period, while it's refundable.
  const emdDaysError =
    emdDays >= 1 && emdDays <= 30 ? "" : CRM_TEXT.enterBetween1And30Business;
  const daysError =
    inspectionDays >= 1 && inspectionDays <= MAX_DAYS
      ? ""
      : CRM_TEXT.enterBetween1AndDays(MAX_DAYS);
  const closingDays = parseInt(form.closingDays, 10) || 0;
  // The EMD goes hard once inspection ends without closing, so closing
  // can't be due before the inspection period is over.
  const closingError =
    closingDays < 1 || closingDays > MAX_DAYS
      ? CRM_TEXT.enterBetween1AndDays(MAX_DAYS)
      : !daysError && closingDays < inspectionDays
        ? CRM_TEXT.closingCantBeBeforeTheInspection
        : "";

  const clauseText = form.clauseText.trim();
  const clauseError = !form.addClause
    ? ""
    : !clauseText
      ? CRM_TEXT.typeTheClauseOrChooseNo
      : clauseText.length > MAX_CLAUSE_LENGTH
        ? CRM_TEXT.keepTheClauseUnderCharacters(MAX_CLAUSE_LENGTH)
        : "";
  const hasError =
    !!emdError || !!emdDaysError || !!daysError || !!closingError;

  // Switching deal type moves the periods to that agreement's defaults,
  // unless they were changed from the other one's.
  function chooseCommercial(commercial) {
    setForm((p) => {
      if (p.commercial === commercial) return p;
      const from = commercial
        ? DEFAULT_OFFER_OPTIONS
        : DEFAULT_COMMERCIAL_OPTIONS;
      const to = commercial
        ? DEFAULT_COMMERCIAL_OPTIONS
        : DEFAULT_OFFER_OPTIONS;
      const keep = (key) =>
        p[key] === String(from[key]) ? String(to[key]) : p[key];
      return {
        ...p,
        commercial,
        inspectionDays: keep("inspectionDays"),
        closingDays: keep("closingDays"),
      };
    });
  }

  // The agreement's options as chosen; the clause is written to fit them.
  const agreementOptions = {
    commercial: form.commercial,
    commercialKind: form.commercialKind,
    allowAssignment: form.commercial || form.allowAssignment,
    emdAmount,
    emdDays,
    inspectionDays,
    closingDays,
  };

  function generate(additionalClause) {
    onGenerate({
      sellerName: form.sellerName.trim().replace(/\s+/g, " "),
      ...agreementOptions,
      clauseText: additionalClause ? clauseText : "",
      additionalClause,
    });
  }

  async function handleSubmit(e) {
    e?.preventDefault();
    if (hasError || drafting) return;
    if (clauseError) return setClauseTouched(true);
    if (!form.addClause) return generate(null);
    // The same words for the same kind of agreement as last time: keep the
    // clause already written.
    const previous = initialOptions.additionalClause;
    if (
      previous &&
      initialOptions.clauseText === clauseText &&
      !!initialOptions.commercial === agreementOptions.commercial &&
      (initialOptions.commercialKind || "business") ===
        agreementOptions.commercialKind &&
      !!initialOptions.allowAssignment === agreementOptions.allowAssignment
    ) {
      return generate(previous);
    }
    setDrafting(true);
    setClauseFailure("");
    try {
      const clause = await requestClauseDraft(
        clauseText,
        offerAgreementText(agreementOptions),
      );
      setDrafting(false);
      generate(clause);
    } catch (err) {
      setDrafting(false);
      setClauseFailure(err.message || CRM_TEXT.writingTheClauseFailed);
    }
  }

  // The clause as typed, when it couldn't be written up.
  function generateAsTyped() {
    const text = clauseText.replace(/\s+/g, " ");
    generate({
      title: CRM_TEXT.additionalTerms,
      subsections: [
        {
          heading: "",
          text:
            text.charAt(0).toUpperCase() +
            text.slice(1) +
            (/[.!?]$/.test(text) ? "" : "."),
        },
      ],
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={CRM_TEXT.generateOffer}
      className="offer-options-modal"
      style={{
        width: "min(460px, 95vw)",
        maxWidth: "min(460px, 95vw)",
        height: "auto",
      }}
      actions={
        <ModalActions
          end={
            <>
              <ActionButton label={CRM_TEXT.cancel} onClick={onClose} />
              <ActionButton
                busy={drafting}
                label={
                  drafting ? CRM_TEXT.writingClauseAbout30s : CRM_TEXT.generate
                }
                tone="primary"
                onClick={handleSubmit}
                disabled={hasError || drafting}
              />
            </>
          }
        />
      }
    >
      <form className="offer-options-body" onSubmit={handleSubmit}>
        <fieldset className="offer-options-choice">
          <legend>{CRM_TEXT.isThisACommercialDeal}</legend>
          <label>
            <input
              type="radio"
              name="dealType"
              checked={!form.commercial}
              onChange={() => chooseCommercial(false)}
            />
            <span>
              <strong>{CRM_TEXT.noResidential}</strong>
              <small>{CRM_TEXT.thePurchaseAndSaleAgreement}</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="dealType"
              checked={form.commercial}
              onChange={() => chooseCommercial(true)}
            />
            <span>
              <strong>{CRM_TEXT.yesCommercial}</strong>
              <small>{CRM_TEXT.aBusinessOrAMultifamilyProperty}</small>
            </span>
          </label>
        </fieldset>

        {form.commercial && (
          <fieldset className="offer-options-choice">
            <legend>{CRM_TEXT.whatKindOfCommercialProperty}</legend>
            <label>
              <input
                type="radio"
                name="commercialKind"
                checked={form.commercialKind !== "multifamily"}
                onChange={() =>
                  setForm((p) => ({ ...p, commercialKind: "business" }))
                }
              />
              <span>
                <strong>{CRM_TEXT.business}</strong>
                <small>{CRM_TEXT.theCommercialPurchaseAndSaleAgreement}</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="commercialKind"
                checked={form.commercialKind === "multifamily"}
                onChange={() =>
                  setForm((p) => ({ ...p, commercialKind: "multifamily" }))
                }
              />
              <span>
                <strong>{CRM_TEXT.multifamily}</strong>
                <small>{CRM_TEXT.theMultifamilyPurchaseAndSaleAgreement}</small>
              </span>
            </label>
          </fieldset>
        )}

        <label className="field">
          <span>{CRM_TEXT.sellerName}</span>
          <input
            value={form.sellerName}
            onChange={(e) =>
              setForm((p) => ({ ...p, sellerName: e.target.value }))
            }
            placeholder={CRM_TEXT.sellersFirstAndLastName}
            aria-label={CRM_TEXT.sellerName}
          />
        </label>

        {!form.commercial && (
          <fieldset className="offer-options-choice">
            <legend>{CRM_TEXT.assignment2}</legend>
            <label>
              <input
                type="radio"
                name="assignment"
                checked={form.allowAssignment}
                onChange={() =>
                  setForm((p) => ({ ...p, allowAssignment: true }))
                }
              />
              <span>
                <strong>{CRM_TEXT.withAssignment}</strong>
                <small>{CRM_TEXT.buyerIsYouWinEstatesAnd}</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="assignment"
                checked={!form.allowAssignment}
                onChange={() =>
                  setForm((p) => ({ ...p, allowAssignment: false }))
                }
              />
              <span>
                <strong>{CRM_TEXT.noAssignment}</strong>
                <small>{CRM_TEXT.buyerIsYouWinEstatesOnly}</small>
              </span>
            </label>
          </fieldset>
        )}

        <label className="field">
          <span>{CRM_TEXT.earnestMoneyDepositEmd}</span>
          <CurrencyInput
            value={form.emdAmount}
            onValueChange={(v) =>
              setForm((p) => ({ ...p, emdAmount: digitsOnly(v) }))
            }
            placeholder="$100"
            aria-label={CRM_TEXT.earnestMoneyDeposit}
          />
          {emdError && <span className="field-error">{emdError}</span>}
        </label>

        <label className="field">
          <span>{CRM_TEXT.emdDueBusinessDaysAfterAcceptance}</span>
          <input
            type="number"
            min={1}
            max={30}
            value={form.emdDays}
            onChange={(e) =>
              setForm((p) => ({ ...p, emdDays: digitsOnly(e.target.value) }))
            }
            placeholder="3"
            aria-label={CRM_TEXT.emdDue}
          />
          {emdDaysError && <span className="field-error">{emdDaysError}</span>}
        </label>

        <label className="field">
          <span>{CRM_TEXT.inspectionPeriodDays}</span>
          <input
            type="number"
            min={1}
            max={MAX_DAYS}
            value={form.inspectionDays}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                inspectionDays: digitsOnly(e.target.value),
              }))
            }
            placeholder={form.commercial ? "30" : "14"}
            aria-label={CRM_TEXT.inspectionPeriod}
          />
          {daysError && <span className="field-error">{daysError}</span>}
        </label>

        <label className="field">
          <span>{CRM_TEXT.closingTimelineDaysAfterAcceptance}</span>
          <input
            type="number"
            min={1}
            max={MAX_DAYS}
            value={form.closingDays}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                closingDays: digitsOnly(e.target.value),
              }))
            }
            placeholder={form.commercial ? "60" : "21"}
            aria-label={CRM_TEXT.closingTimeline}
          />
          {closingError && <span className="field-error">{closingError}</span>}
        </label>

        <fieldset className="offer-options-choice">
          <legend>{CRM_TEXT.addAClause}</legend>
          <label>
            <input
              type="radio"
              name="addClause"
              checked={!form.addClause}
              onChange={() => {
                setForm((p) => ({ ...p, addClause: false }));
                setClauseFailure("");
              }}
            />
            <span>
              <strong>{CRM_TEXT.no}</strong>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="addClause"
              checked={form.addClause}
              onChange={() => setForm((p) => ({ ...p, addClause: true }))}
            />
            <span>
              <strong>{CRM_TEXT.yesAddAClause}</strong>
              <small>{CRM_TEXT.typeItInYourOwnWords}</small>
            </span>
          </label>
        </fieldset>

        {form.addClause && (
          <label className="field">
            <span>{CRM_TEXT.clause}</span>
            <textarea
              rows={4}
              value={form.clauseText}
              onChange={(e) => {
                setForm((p) => ({ ...p, clauseText: e.target.value }));
                setClauseFailure("");
              }}
              onBlur={(e) =>
                setForm((p) => ({ ...p, clauseText: e.target.value.trim() }))
              }
              placeholder={CRM_TEXT.eGSellerCanStayIn}
              aria-label={CRM_TEXT.clause}
              disabled={drafting}
            />
            {clauseError && (clauseTouched || form.clauseText !== "") && (
              <span className="field-error">{clauseError}</span>
            )}
            {clauseFailure && (
              <span className="field-error" role="alert">
                {CRM_TEXT.couldntWriteUpTheClause} {clauseFailure}{" "}
                <button
                  type="button"
                  className="offer-options-link"
                  onClick={generateAsTyped}
                >
                  {CRM_TEXT.addItAsTyped}
                </button>
              </span>
            )}
          </label>
        )}

        {/* Lets Enter submit from any input. */}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

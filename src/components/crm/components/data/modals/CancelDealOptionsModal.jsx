import { useEffect, useState } from "react";
import Modal from "../../../../modal/Modal";
import CurrencyInput from "../../../../elements/CurrencyInput";
import ModalActions, { ActionButton } from "../../../../elements/ModalActions";
import { trimFieldOnBlur } from "../../../../../utils/utils";
import { EMD_NONE, EMD_OTHER, EMD_REFUND } from "./MutualReleasePdfTemplate";
import { CRM_TEXT } from "../../../../../constants/strings";

function digitsOnly(value) {
  return String(value ?? "").replace(/[^0-9]/g, "");
}

function toForm({ sellerName, agreementDate, emdAmount }) {
  return {
    sellerName: sellerName || "",
    agreementDate: agreementDate || "",
    escrowNumber: "",
    emdHandling: EMD_REFUND,
    emdAmount: emdAmount > 0 ? String(emdAmount) : "",
    emdOther: "",
  };
}

// Cancel Deal: the details of the Mutual Release & Cancellation Agreement,
// filled in from the deal (seller, the offer's date and EMD) and editable,
// before it's generated. Opens fresh from the deal every time.
export default function CancelDealOptionsModal({
  isOpen,
  onClose,
  onGenerate,
  sellerName,
  agreementDate,
  emdAmount,
}) {
  const [form, setForm] = useState(() =>
    toForm({ sellerName, agreementDate, emdAmount }),
  );

  // Reset only when the window opens.
  useEffect(() => {
    if (isOpen) setForm(toForm({ sellerName, agreementDate, emdAmount }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const amount = parseInt(form.emdAmount, 10) || 0;
  const amountError =
    form.emdHandling === EMD_REFUND && amount <= 0
      ? CRM_TEXT.enterTheEmdAmountToRefund
      : "";
  const otherError =
    form.emdHandling === EMD_OTHER && !form.emdOther.trim()
      ? CRM_TEXT.sayHowTheEmdIsHandled
      : "";

  function handleSubmit(e) {
    e?.preventDefault();
    if (amountError || otherError) return;
    onGenerate({
      sellerName: form.sellerName.trim(),
      agreementDate: form.agreementDate,
      escrowNumber: form.escrowNumber.trim(),
      emdHandling: form.emdHandling,
      emdAmount: amount,
      emdOther: form.emdOther.trim(),
    });
  }

  const update = (key) => (e) =>
    setForm((p) => ({ ...p, [key]: e.target.value }));
  const chooseEmd = (emdHandling) => setForm((p) => ({ ...p, emdHandling }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={CRM_TEXT.cancelDeal}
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
              <ActionButton label={CRM_TEXT.back} onClick={onClose} />
              <ActionButton
                label={CRM_TEXT.generateRelease}
                tone="primary"
                onClick={handleSubmit}
                disabled={!!amountError || !!otherError}
              />
            </>
          }
        />
      }
    >
      <form className="offer-options-body" onSubmit={handleSubmit}>
        <p className="offer-options-intro">
          {CRM_TEXT.generatesTheMutualReleaseCancellationAgreement}
        </p>

        <label className="field">
          <span>{CRM_TEXT.sellerNameS2}</span>
          <input
            value={form.sellerName}
            onChange={update("sellerName")}
            onBlur={trimFieldOnBlur(update("sellerName"))}
            placeholder={CRM_TEXT.sellersFirstAndLastName}
            aria-label={CRM_TEXT.sellerName}
          />
        </label>

        <label className="field">
          <span>{CRM_TEXT.agreementDate}</span>
          <input
            type="date"
            value={form.agreementDate}
            onChange={update("agreementDate")}
            aria-label={CRM_TEXT.agreementDate}
          />
        </label>

        <label className="field">
          <span>{CRM_TEXT.escrowFileNoOptional}</span>
          <input
            value={form.escrowNumber}
            onChange={update("escrowNumber")}
            onBlur={trimFieldOnBlur(update("escrowNumber"))}
            placeholder={CRM_TEXT.leftBlankToFillInBy}
            aria-label={CRM_TEXT.escrowFileNo}
          />
        </label>

        <fieldset className="offer-options-choice">
          <legend>{CRM_TEXT.earnestMoneyDepositEmd}</legend>
          <label>
            <input
              type="radio"
              name="emdHandling"
              checked={form.emdHandling === EMD_REFUND}
              onChange={() => chooseEmd(EMD_REFUND)}
            />
            <span>
              <strong>{CRM_TEXT.refundInFullToBuyer}</strong>
              <small>{CRM_TEXT.theEmdHeldByEscrowTitle}</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="emdHandling"
              checked={form.emdHandling === EMD_NONE}
              onChange={() => chooseEmd(EMD_NONE)}
            />
            <span>
              <strong>{CRM_TEXT.noEmdWasDeposited}</strong>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="emdHandling"
              checked={form.emdHandling === EMD_OTHER}
              onChange={() => chooseEmd(EMD_OTHER)}
            />
            <span>
              <strong>{CRM_TEXT.other}</strong>
              <small>{CRM_TEXT.writeInHowItsHandled}</small>
            </span>
          </label>
        </fieldset>

        {form.emdHandling === EMD_REFUND && (
          <label className="field">
            <span>{CRM_TEXT.emdAmount}</span>
            <CurrencyInput
              value={form.emdAmount}
              onValueChange={(v) =>
                setForm((p) => ({ ...p, emdAmount: digitsOnly(v) }))
              }
              placeholder="$100"
              aria-label={CRM_TEXT.emdAmount}
            />
            {amountError && <span className="field-error">{amountError}</span>}
          </label>
        )}

        {form.emdHandling === EMD_OTHER && (
          <label className="field">
            <span>{CRM_TEXT.howTheEmdIsHandled}</span>
            <input
              value={form.emdOther}
              onChange={update("emdOther")}
              onBlur={trimFieldOnBlur(update("emdOther"))}
              placeholder={CRM_TEXT.eG50ReleasedToSeller}
              aria-label={CRM_TEXT.howTheEmdIsHandled}
            />
            {otherError && <span className="field-error">{otherError}</span>}
          </label>
        )}

        {/* Lets Enter submit from any input. */}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

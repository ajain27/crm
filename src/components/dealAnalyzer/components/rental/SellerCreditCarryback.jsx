import { Field, AnimatedAmount } from "../../../elements/elements";
import { parsePercent } from "../../../../utils/utils";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

export function SellerCreditCarrybackField({
  value,
  purchasePrice,
  onChange,
  onBlur,
  fmt,
}) {
  const pct = parsePercent(value);
  const amount = purchasePrice * (pct / 100);
  return (
    <>
      <Field
        label={DEAL_ANALYZER_TEXT.sellerCreditCarryback}
        name="sellerCarryback"
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={DEAL_ANALYZER_TEXT.eG3}
      />
      {amount > 0 && (
        <label className="field deal-analyzer-output">
          <span>{DEAL_ANALYZER_TEXT.sellerCreditCarrybackAmount}</span>
          <input value={fmt(amount)} readOnly tabIndex={-1} />
        </label>
      )}
    </>
  );
}

export function SellerCreditCarrybackSummaryRow({ pct, amount, fmt }) {
  if (!(amount > 0)) return null;
  return (
    <div>
      <span>
        {DEAL_ANALYZER_TEXT.sellerCreditCarryback2}
        {pct}%)
      </span>
      <strong className="deal-analyzer-return-positive">
        −<AnimatedAmount value={amount} format={fmt} />
      </strong>
    </div>
  );
}

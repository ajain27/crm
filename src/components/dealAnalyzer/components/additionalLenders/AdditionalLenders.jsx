import { Plus, Trash2 } from "lucide-react";
import { Field } from "../../../elements/elements";
import {
  parseCurrency,
  parsePercent,
  fmtCurrencyInput,
} from "../../../../utils/utils";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

export function createEmptyLender(
  amount = "",
  rate = "",
  term = "",
  auto = false,
) {
  return { id: crypto.randomUUID(), amount, rate, term, auto };
}

// Standard amortization (P&I) — no interest-only shortcut. A lender with no
// term contributes $0 until one is entered, so this preview always agrees
// with the totals computed from calcLenderMonthlyPayment downstream.
function calcPMT(annualRatePct, termYears, principal) {
  if (principal <= 0 || termYears <= 0) return 0;
  if (annualRatePct <= 0) return principal / (termYears * 12);
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

export function calcLenderMonthlyPayment(lenders) {
  return lenders.reduce((sum, l) => {
    const amount = parseCurrency(l.amount);
    const rate = parsePercent(l.rate);
    const term = parseInt(l.term || "0", 10) || 0;
    return sum + calcPMT(rate, term, amount);
  }, 0);
}

export function calcLenderTotal(lenders) {
  return lenders.reduce((sum, l) => sum + parseCurrency(l.amount), 0);
}

export default function AdditionalLenders({
  lenders,
  setLenders,
  onMutate,
  newLenderAmount = "",
  newLenderRate = "",
  newLenderTerm = "",
  // Optional deal-level field (e.g. Lender LTV) shown as the first column of
  // the first lender row; later rows get a spacer so their columns line up.
  leadingField = null,
}) {
  function notify() {
    if (onMutate) onMutate();
  }

  function handleAdd() {
    setLenders((prev) => [
      ...prev,
      createEmptyLender(
        newLenderAmount,
        newLenderRate,
        newLenderTerm,
        Boolean(newLenderAmount),
      ),
    ]);
    notify();
  }

  function handleRemove(id) {
    setLenders((prev) => prev.filter((l) => l.id !== id));
    notify();
  }

  function handleAmountChange(id, value) {
    setLenders((prev) =>
      prev.map((l) =>
        l.id === id
          ? { ...l, amount: fmtCurrencyInput(value), auto: false }
          : l,
      ),
    );
    notify();
  }

  function handleRateChange(id, value) {
    setLenders((prev) =>
      prev.map((l) =>
        l.id === id ? { ...l, rate: value.replace(/[^0-9.%]/g, "") } : l,
      ),
    );
    notify();
  }

  function handleRateBlur(id, value) {
    if (!value) return;
    const numeric = value.replace(/[^0-9.]/g, "");
    if (!numeric) return;
    setLenders((prev) =>
      prev.map((l) => (l.id === id ? { ...l, rate: `${numeric}%` } : l)),
    );
  }

  function handleTermChange(id, value) {
    setLenders((prev) =>
      prev.map((l) =>
        l.id === id ? { ...l, term: value.replace(/[^0-9]/g, "") } : l,
      ),
    );
    notify();
  }

  return (
    <>
      <div className="deal-analyzer-section-label">
        {DEAL_ANALYZER_TEXT.additionalLenders}
      </div>
      <div className="deal-analyzer-form-grid">
        {lenders.map((lender, idx) => {
          const amount = parseCurrency(lender.amount);
          const rate = parsePercent(lender.rate);
          const term = parseInt(lender.term || "0", 10) || 0;
          const monthlyPayment = calcPMT(rate, term, amount);
          return (
            <div
              key={lender.id}
              className={`additional-lender-row${
                leadingField ? " additional-lender-row--with-leading" : ""
              }`}
            >
              {leadingField &&
                (idx === 0 ? (
                  leadingField
                ) : (
                  <div className="additional-lender-spacer" aria-hidden />
                ))}
              <Field
                currency
                label={DEAL_ANALYZER_TEXT.lenderAmount(idx + 1)}
                wrapperClassName={lender.auto ? "deal-analyzer-output" : ""}
                name={`lender-amount-${lender.id}`}
                value={lender.amount}
                onChange={(e) => handleAmountChange(lender.id, e.target.value)}
                placeholder={DEAL_ANALYZER_TEXT.eG25000}
                readOnly={lender.auto}
                tabIndex={lender.auto ? -1 : undefined}
              />
              <Field
                label={DEAL_ANALYZER_TEXT.lenderRate(idx + 1)}
                name={`lender-rate-${lender.id}`}
                value={lender.rate}
                onChange={(e) => handleRateChange(lender.id, e.target.value)}
                onBlur={(e) => handleRateBlur(lender.id, e.target.value)}
                placeholder={DEAL_ANALYZER_TEXT.eG10}
              />
              <Field
                label={DEAL_ANALYZER_TEXT.lenderTermYears(idx + 1)}
                name={`lender-term-${lender.id}`}
                value={lender.term}
                onChange={(e) => handleTermChange(lender.id, e.target.value)}
                placeholder={DEAL_ANALYZER_TEXT.eG5}
              />
              <button
                type="button"
                className="leads-delete-btn additional-lender-remove"
                onClick={() => handleRemove(lender.id)}
                title={DEAL_ANALYZER_TEXT.removeLender(idx + 1)}
                aria-label={DEAL_ANALYZER_TEXT.removeLender(idx + 1)}
                style={{ marginBottom: "0.5rem" }}
              >
                <Trash2 size={14} />
              </button>
              {amount > 0 && rate > 0 && (
                <span
                  style={{
                    gridColumn: "1 / -1",
                    fontSize: "0.8rem",
                    color: "var(--muted)",
                  }}
                >
                  {term > 0
                    ? DEAL_ANALYZER_TEXT.monthlyPayment(
                        monthlyPayment.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                      )
                    : DEAL_ANALYZER_TEXT.addATermToCalculateThe}
                </span>
              )}
            </div>
          );
        })}
        <div style={{ gridColumn: "1 / -1" }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleAdd}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={14} />
            {DEAL_ANALYZER_TEXT.addLender}
          </button>
        </div>
      </div>
    </>
  );
}

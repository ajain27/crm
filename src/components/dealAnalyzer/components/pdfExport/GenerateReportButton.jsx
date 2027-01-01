import { Download } from "lucide-react";
import Spinner from "../../../elements/Spinner";
import { DEAL_ANALYZER_TEXT } from "../../../../constants/strings";

// `bare` skips the wrapping `.deal-analyzer-actions` div — use it when
// rendering more than one report button so the caller supplies a single
// shared wrapper instead of stacking padded wrappers side by side.
export default function GenerateReportButton({
  onClick,
  exporting,
  label = DEAL_ANALYZER_TEXT.generateReport,
  bare = false,
}) {
  const button = (
    <button
      className="primary-btn form-btn"
      type="button"
      onClick={onClick}
      disabled={exporting}
    >
      {exporting ? (
        <Spinner size={14} decorative className="spinner--current" />
      ) : (
        <Download size={14} />
      )}
      {exporting ? DEAL_ANALYZER_TEXT.generating : label}
    </button>
  );

  if (bare) return button;

  return (
    <div className="deal-analyzer-actions" style={{ marginTop: "1.25rem" }}>
      {button}
    </div>
  );
}

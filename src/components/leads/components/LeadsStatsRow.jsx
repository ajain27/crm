import { SimpleStat } from "../../elements/elements";
import { LEADS_TEXT } from "../../../constants/strings";

export default function LeadsStatsRow({
  showTypeStats,
  residentialCount,
  commercialCount,
  ppcActiveCount,
  ppcDeletedCount,
  pplCount,
}) {
  return (
    <div className="leads-stats-row" data-reveal>
      {showTypeStats && (
        <>
          <SimpleStat
            label={LEADS_TEXT.residential}
            value={residentialCount}
            colorTheme="blue"
          />
          <SimpleStat
            label={LEADS_TEXT.commercial}
            value={commercialCount}
            colorTheme="orange"
          />
        </>
      )}
      {/* PPC counts every lead the campaign produced, including deleted ones. */}
      <SimpleStat
        label={LEADS_TEXT.ppcCampaign}
        value={ppcActiveCount + ppcDeletedCount}
        subtitle={
          ppcActiveCount > 0 ? LEADS_TEXT.active(ppcActiveCount) : undefined
        }
        colorTheme="green"
      />
      <SimpleStat
        label={LEADS_TEXT.pplCampaign}
        value={pplCount}
        subtitle={pplCount > 0 ? LEADS_TEXT.active(pplCount) : undefined}
        colorTheme="blue"
      />
    </div>
  );
}

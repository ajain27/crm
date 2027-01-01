import { Home, DollarSign, TrendingUp, Users } from "lucide-react";
import { SimpleStat } from "../elements/elements";
import { currency } from "../../utils/utils";
import { RENTAL_MANAGEMENT_TEXT } from "../../constants/strings";

export default function RentalStatsGrid({
  propertiesCount,
  totalRent,
  totalMortgage,
  netCashflow,
  section8Count,
  regularCount,
  totalRentAllProperties,
  netCashflowAllProperties,
  accumulatedRentCollected,
  statsSubtitle,
}) {
  return (
    <section
      className="stats-grid"
      data-reveal-group
      style={{ "--reveal-delay": "60ms" }}
    >
      <SimpleStat
        icon={<Home size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.properties}
        subtitle={statsSubtitle}
        value={propertiesCount}
        colorTheme="green"
      />
      <SimpleStat
        icon={<DollarSign size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.monthlyRent}
        subtitle={statsSubtitle}
        numericValue={totalRent}
        format={currency}
        colorTheme="green"
      />
      <SimpleStat
        icon={<DollarSign size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.monthlyMortgage}
        subtitle={statsSubtitle}
        numericValue={totalMortgage}
        format={currency}
        colorTheme="orange"
      />
      <SimpleStat
        icon={<TrendingUp size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.netCashflow}
        subtitle={RENTAL_MANAGEMENT_TEXT.rentMortgageFees}
        numericValue={netCashflow}
        format={currency}
        colorTheme={netCashflow < 0 ? "red" : "green"}
        valueClassName={netCashflow < 0 ? "rm-negative" : undefined}
      />
      <SimpleStat
        icon={<Users size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.section8}
        subtitle={statsSubtitle}
        value={section8Count}
        colorTheme="orange"
      />
      <SimpleStat
        icon={<Users size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.regular}
        subtitle={statsSubtitle}
        value={regularCount}
        colorTheme="green"
      />
      <SimpleStat
        icon={<DollarSign size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.totalRentAll}
        subtitle={RENTAL_MANAGEMENT_TEXT.acrossAllProperties}
        numericValue={totalRentAllProperties}
        format={currency}
        colorTheme="blue"
      />
      <SimpleStat
        icon={<TrendingUp size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.netRentAccumulated}
        subtitle={RENTAL_MANAGEMENT_TEXT.totalCollectedMinusMortgagesAndFees}
        numericValue={netCashflowAllProperties}
        format={currency}
        colorTheme={netCashflowAllProperties < 0 ? "red" : "green"}
        valueClassName={
          netCashflowAllProperties < 0 ? "rm-negative" : undefined
        }
      />
      <SimpleStat
        icon={<DollarSign size={20} />}
        label={RENTAL_MANAGEMENT_TEXT.accumulatedGrossRent}
        subtitle={RENTAL_MANAGEMENT_TEXT.totalCollectedFromAllTenants}
        numericValue={accumulatedRentCollected}
        format={currency}
        colorTheme="green"
      />
    </section>
  );
}

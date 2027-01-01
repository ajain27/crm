import { RedfinLink, ZillowLink } from "../leads/components/LeadTableCells";

// A listed home on Zillow and Redfin: its own pages when the listing has
// them, else found by its address.
export default function ListingLinks({ listing: l }) {
  return (
    <>
      <ZillowLink address={l.address} url={l.zillowUrl} />
      <RedfinLink address={l.address} url={l.redfinUrl} />
    </>
  );
}

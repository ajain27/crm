import { useState } from "react";
import {
  CheckCircle2,
  Database,
  ExternalLink,
  Globe,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import Modal from "../modal/Modal";
import {
  CATEGORY_BY_ID,
  DISTRESS_CATEGORIES,
} from "../../utils/publicRecordsShared";
import { PUBLIC_RECORDS_TEXT } from "../../constants/strings";

export default function SourcesModal({
  isOpen,
  onClose,
  stateInfo,
  stateMeta,
  sourceConfig,
  customFeeds = [],
  onAddCustomFeed,
  onRemoveCustomFeed,
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("tax_delinquent");
  const [county, setCounty] = useState("");
  const [error, setError] = useState("");

  if (!stateInfo) return null;

  const stateCustomFeeds = customFeeds.filter(
    (f) => f.state === stateInfo.code,
  );
  const lastRunSources = Array.isArray(stateMeta?.sources)
    ? stateMeta.sources
    : [];
  const portals = sourceConfig?.countyPortals || [];

  function handleAdd(e) {
    e.preventDefault();
    setError("");
    const cleanUrl = url.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError(PUBLIC_RECORDS_TEXT.enterAValidHttpsArcgisFeatureserver);
      return;
    }
    const feed = {
      id: `custom-${stateInfo.code.toLowerCase()}-${Date.now()}`,
      state: stateInfo.code,
      name:
        name.trim() ||
        PUBLIC_RECORDS_TEXT.openDataFeed(county.trim() || stateInfo.name),
      url: cleanUrl,
      category,
      county: county.trim(),
      type: /FeatureServer|MapServer/i.test(cleanUrl) ? "arcgis" : "socrata",
    };
    onAddCustomFeed(feed);
    setName("");
    setUrl("");
    setCounty("");
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={PUBLIC_RECORDS_TEXT.governmentDataSources(
        stateInfo.name,
        stateInfo.code,
      )}
      style={{
        width: "min(780px, 96vw)",
        maxWidth: "min(780px, 96vw)",
        height: "auto",
      }}
    >
      <div className="pr-modal-body">
        {/* Live Automated API Feeds */}
        <div className="pr-skip-section">
          <div className="pr-skip-section-head">
            <div>
              <h4>{PUBLIC_RECORDS_TEXT.automatedWeeklyGovernmentFeeds}</h4>
              <p>{PUBLIC_RECORDS_TEXT.pulledAutomaticallyEvery7DaysFrom}</p>
            </div>
          </div>

          {lastRunSources.length > 0 ? (
            <div className="pr-source-list">
              {lastRunSources.map((src, i) => {
                const cat = CATEGORY_BY_ID[src.category];
                return (
                  <div
                    key={`${src.id || src.name}-${i}`}
                    className="pr-source-item"
                  >
                    <div className="pr-source-main">
                      {src.status === "ok" ? (
                        <CheckCircle2 size={16} className="pr-icon-ok" />
                      ) : (
                        <XCircle size={16} className="pr-icon-warn" />
                      )}
                      <div>
                        <div className="pr-source-title">
                          <strong>{src.name}</strong>
                          {src.discovered && (
                            <span className="pr-badge pr-badge--muted">
                              {PUBLIC_RECORDS_TEXT.autoDiscovered}
                            </span>
                          )}
                          <span
                            className={`pr-badge pr-badge--${cat?.color || "blue"}`}
                          >
                            {cat?.shortLabel || src.category}
                          </span>
                        </div>
                        <div className="pr-source-sub">
                          <span>
                            {src.count || 0} {PUBLIC_RECORDS_TEXT.recordsPulled}
                          </span>
                          {src.error && (
                            <span className="pr-amount-due">({src.error})</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pr-icon-link"
                        title={PUBLIC_RECORDS_TEXT.openOfficialPortal}
                      >
                        <ExternalLink size={15} />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="pr-muted-note">
              {PUBLIC_RECORDS_TEXT.clickPull} {stateInfo.name}{" "}
              {PUBLIC_RECORDS_TEXT.nowToQueryLiveGovernmentEndpoints}
            </p>
          )}
        </div>

        {/* Custom Government API Endpoints */}
        <div className="pr-skip-section">
          <h4>
            {PUBLIC_RECORDS_TEXT.addCustomCountyOpenDataEndpoint}
            {stateInfo.code})
          </h4>
          <p className="pr-muted-note">
            {PUBLIC_RECORDS_TEXT.pasteAnyCountyOrCityArcgis}{" "}
            <code>{PUBLIC_RECORDS_TEXT.featureserver0}</code>{" "}
            {PUBLIC_RECORDS_TEXT.orSocrata}{" "}
            <code>{PUBLIC_RECORDS_TEXT.json}</code>{" "}
            {PUBLIC_RECORDS_TEXT.endpointToIncludeItInEvery}
          </p>

          {stateCustomFeeds.length > 0 && (
            <div className="pr-source-list">
              {stateCustomFeeds.map((f) => (
                <div key={f.id} className="pr-source-item">
                  <div className="pr-source-main">
                    <Database size={15} />
                    <div>
                      <div className="pr-source-title">
                        <strong>{f.name}</strong>
                        <span className="pr-badge pr-badge--blue">
                          {CATEGORY_BY_ID[f.category]?.shortLabel || f.category}
                        </span>
                      </div>
                      <div className="pr-source-sub">{f.url}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pr-icon-btn danger"
                    onClick={() => onRemoveCustomFeed(f.id)}
                    aria-label={PUBLIC_RECORDS_TEXT.remove(f.name)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form className="pr-custom-feed-form" onSubmit={handleAdd}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={PUBLIC_RECORDS_TEXT.feedNameEGOaklandCounty}
            />
            <input
              type="text"
              value={county}
              onChange={(e) => setCounty(e.target.value)}
              placeholder={PUBLIC_RECORDS_TEXT.county}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label={PUBLIC_RECORDS_TEXT.distressCategory2}
            >
              {DISTRESS_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="url"
              className="pr-span-2"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={PUBLIC_RECORDS_TEXT.httpsFeatureserver0OrHttpsData}
              required
            />
            <button type="submit" className="primary-btn pr-btn-sm">
              <Plus size={14} /> {PUBLIC_RECORDS_TEXT.addFeed}
            </button>
          </form>
          {error && <p className="pr-amount-due">{error}</p>}
        </div>

        {/* Official County Probate & Tax Delinquent Portals */}
        {portals.length > 0 && (
          <div className="pr-skip-section">
            <h4>
              {PUBLIC_RECORDS_TEXT.official} {stateInfo.name}{" "}
              {PUBLIC_RECORDS_TEXT.countyPortalsProbateTaxRolls}
            </h4>
            <p className="pr-muted-note">
              {PUBLIC_RECORDS_TEXT.countiesThatPublishProbateDocketsOr}
            </p>
            <div className="pr-free-links-grid">
              {portals.map((p) => {
                const cat = CATEGORY_BY_ID[p.category];
                return (
                  <a
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pr-site-link"
                  >
                    <Globe size={14} />
                    <span>{p.name}</span>
                    <span
                      className={`pr-badge pr-badge--${cat?.color || "blue"}`}
                    >
                      {cat?.shortLabel || p.category}
                    </span>
                    <ExternalLink size={13} />
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

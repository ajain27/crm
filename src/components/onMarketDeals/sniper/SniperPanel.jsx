import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Crosshair,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  batchUpsertSniperQueueItems,
  fetchSniperConfig,
  saveSniperConfig,
  subscribeToSniperQueue,
  updateSniperQueueItem,
} from "../../../firebase/sniperStore";
import {
  requestListingDetails,
  requestMarketListings,
} from "../../../services/marketListingsService";
import { requestSendSms } from "../../../services/smsService";
import { combineCityResults, money } from "../marketDeals";
import {
  DEFAULT_SNIPER_CONFIG,
  SNIPER_CITIES_BY_STATE,
  SNIPER_KEYWORDS,
  SNIPER_TARGET_STATES,
  buildSniperSmsMessage,
  countSentToday,
  evaluateSniperListing,
  extractAgentContact,
} from "../../../utils/sniperShared";
import { smsThreadKey } from "../../../utils/smsShared";
import { displayPhone } from "../../../utils/utils";
import SmsChatDrawer from "../../sms/SmsChatDrawer";
import "./SniperPanel.css";

const MAX_SNIPER_CITIES_PER_RUN = 4;
const MAX_RETRIES = 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withRetry(load, isCancelled, onWait) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await load();
    } catch (err) {
      if (isCancelled() || !err?.retryAfter || attempt >= MAX_RETRIES) {
        throw err;
      }
      onWait(err.retryAfter);
      await sleep((err.retryAfter + 1) * 1000);
      if (isCancelled()) throw err;
    }
  }
}

export default function SniperPanel({ currentUser, onCountChange }) {
  const userId = currentUser?.id || "";
  const senderName =
    [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(" ") ||
    currentUser?.name ||
    "";

  const [config, setConfig] = useState({ ...DEFAULT_SNIPER_CONFIG });
  const [queue, setQueue] = useState([]);
  const [subTab, setSubTab] = useState("review"); // review | sent | skipped
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState("");
  const [statusMsg, setStatusMsg] = useState(null);
  const [sendingId, setSendingId] = useState("");
  const [drafts, setDrafts] = useState({});
  const [chatTarget, setChatTarget] = useState(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    fetchSniperConfig(userId)
      .then((loaded) => {
        if (!alive) return;
        const safeStates = (loaded.states || []).filter((s) =>
          SNIPER_TARGET_STATES.includes(String(s).toUpperCase()),
        );
        setConfig({
          ...DEFAULT_SNIPER_CONFIG,
          ...loaded,
          states: safeStates.length ? safeStates : [...SNIPER_TARGET_STATES],
          propertyType: "SINGLE_FAMILY",
        });
      })
      .catch(() => {});
    const unsub = subscribeToSniperQueue(userId, (items) => {
      setQueue(items);
    });
    return () => {
      alive = false;
      unsub?.();
    };
  }, [userId]);

  const reviewItems = useMemo(
    () => queue.filter((item) => item.status === "pending_review"),
    [queue],
  );
  const sentItems = useMemo(
    () => queue.filter((item) => item.status === "sent"),
    [queue],
  );
  const skippedItems = useMemo(
    () => queue.filter((item) => item.status === "skipped"),
    [queue],
  );

  useEffect(() => {
    onCountChange?.(reviewItems.length);
  }, [reviewItems.length, onCountChange]);

  const sentToday = useMemo(() => countSentToday(queue), [queue]);
  const dailyCap = Number(config.dailyCap) || 10;
  const remainingToday = Math.max(0, dailyCap - sentToday);

  async function patchConfig(partial) {
    const next = {
      ...config,
      ...partial,
      states: (partial.states ?? config.states).filter((s) =>
        SNIPER_TARGET_STATES.includes(String(s).toUpperCase()),
      ),
      propertyType: "SINGLE_FAMILY",
    };
    setConfig(next);
    if (userId) {
      await saveSniperConfig(userId, next).catch(() => {});
    }
  }

  function toggleState(code) {
    const current = config.states || [];
    const next = current.includes(code)
      ? current.filter((c) => c !== code)
      : [...current, code];
    if (!next.length) return;
    patchConfig({ states: next });
  }

  async function handleRunSniper() {
    if (running || !userId) return;
    cancelRef.current = false;
    setRunning(true);
    setStatusMsg(null);
    setProgress("Preparing target cities (>100k population)…");

    const allCities = config.states.flatMap(
      (st) => SNIPER_CITIES_BY_STATE[st] || [],
    );
    // Pick up to 4 cities per run to protect Firecrawl credits.
    const citiesToScan = allCities.slice(0, MAX_SNIPER_CITIES_PER_RUN);
    const existingIds = new Set(queue.map((q) => String(q.listingId)));
    const cooldownMs = (Number(config.agentCooldownDays) || 14) * 86400000;
    const recentAgentKeys = new Set(
      queue
        .filter(
          (q) =>
            q.status === "sent" &&
            q.agentPhoneKey &&
            Date.now() - Date.parse(q.sentAt || 0) < cooldownMs,
        )
        .map((q) => q.agentPhoneKey),
    );

    let addedReview = 0;
    let addedSkipped = 0;
    let fetchErrorCount = 0;
    let firstFetchError = "";

    try {
      for (let i = 0; i < citiesToScan.length; i++) {
        if (cancelRef.current) break;
        const { city, state } = citiesToScan[i];
        setProgress(
          `Scanning ${city}, ${state} (${i + 1}/${citiesToScan.length})…`,
        );

        const byKeyword = {};
        for (const keyword of SNIPER_KEYWORDS.slice(0, 4)) {
          if (cancelRef.current) break;
          try {
            const listings = await withRetry(
              () => requestMarketListings({ city, state, keyword }),
              () => cancelRef.current,
              (sec) =>
                setProgress(
                  `Firecrawl rate limit — waiting ${sec + 1}s before continuing ${city}, ${state}…`,
                ),
            );
            byKeyword[keyword] = Array.isArray(listings) ? listings : [];
          } catch (err) {
            if (cancelRef.current) break;
            fetchErrorCount += 1;
            if (!firstFetchError) {
              firstFetchError = err?.message || "Could not load listings.";
            }
            console.warn("[Sniper] keyword fetch failed", city, keyword, err);
            byKeyword[keyword] = [];
          }
        }

        const combined = combineCityResults(byKeyword, []);
        const cityBatch = [];
        for (const listing of combined) {
          if (cancelRef.current) break;
          if (!listing?.id || existingIds.has(String(listing.id))) continue;
          existingIds.add(String(listing.id));

          // First-pass filter before spending a details scrape.
          const prelim = evaluateSniperListing(listing, config, {
            sentListingIds: new Set(),
            recentAgentKeys,
          });
          if (!prelim.eligible) {
            cityBatch.push({
              listingId: String(listing.id),
              address: listing.address || listing.street || "",
              street: listing.street || "",
              city: listing.city || city,
              state: listing.state || state,
              price: Number(listing.price) || 0,
              daysOnMarket: Number(listing.daysOnMarket) || 0,
              homeType: listing.homeType || "",
              url: listing.url || "",
              score: prelim.score,
              reasons: prelim.reasons,
              rejects: prelim.rejects,
              status: "skipped",
              createdAt: new Date().toISOString(),
            });
            addedSkipped += 1;
            continue;
          }

          // Fetch listing details for agent phone + full description.
          let fullListing = listing;
          let detailsFailed = false;
          if (listing.url) {
            setProgress(
              `Checking agent & hard-sell filters for ${listing.street || listing.address}…`,
            );
            try {
              const det = await withRetry(
                () => requestListingDetails(listing.url),
                () => cancelRef.current,
                (sec) =>
                  setProgress(
                    `Firecrawl rate limit — waiting ${sec + 1}s to load ${listing.street || listing.address}…`,
                  ),
              );
              fullListing = {
                ...listing,
                description: det?.description || listing.description || "",
                agent: det?.agent || listing.agent || {},
                broker: det?.broker || listing.broker || {},
                statusText: det?.statusText || listing.statusText || "",
              };
            } catch (err) {
              if (cancelRef.current) break;
              detailsFailed = true;
              fetchErrorCount += 1;
              if (!firstFetchError) {
                firstFetchError =
                  err?.message || "Could not load listing details.";
              }
              console.warn("[Sniper] details fetch failed", listing.url, err);
            }
          }

          if (detailsFailed) {
            // Don't permanently skip a good listing just because Firecrawl
            // rate-limited or failed the details request.
            continue;
          }

          const finalEval = evaluateSniperListing(fullListing, config, {
            sentListingIds: new Set(),
            recentAgentKeys,
          });
          const agent = extractAgentContact(fullListing);

          if (!finalEval.eligible || !agent.phoneKey) {
            const reasonsOut = !agent.phoneKey
              ? [...finalEval.rejects, "No listing agent phone"]
              : finalEval.rejects;
            cityBatch.push({
              listingId: String(fullListing.id),
              address: fullListing.address || fullListing.street || "",
              street: fullListing.street || "",
              city: fullListing.city || city,
              state: fullListing.state || state,
              price: Number(fullListing.price) || 0,
              daysOnMarket: Number(fullListing.daysOnMarket) || 0,
              homeType: fullListing.homeType || "",
              url: fullListing.url || "",
              agentName: agent.name,
              agentPhone: agent.phone,
              agentPhoneKey: agent.phoneKey,
              score: finalEval.score,
              reasons: finalEval.reasons,
              rejects: reasonsOut,
              status: "skipped",
              createdAt: new Date().toISOString(),
            });
            addedSkipped += 1;
            continue;
          }

          const message = buildSniperSmsMessage({
            agentName: agent.name,
            street: fullListing.street,
            address: fullListing.address,
            daysOnMarket: Number(fullListing.daysOnMarket) || null,
            senderName,
          });

          cityBatch.push({
            listingId: String(fullListing.id),
            address: fullListing.address || fullListing.street || "",
            street: fullListing.street || "",
            city: fullListing.city || city,
            state: fullListing.state || state,
            price: Number(fullListing.price) || 0,
            daysOnMarket: Number(fullListing.daysOnMarket) || 0,
            homeType: fullListing.homeType || "",
            url: fullListing.url || "",
            agentName: agent.name,
            agentPhone: agent.phone,
            agentPhoneKey: agent.phoneKey,
            score: finalEval.score,
            reasons: finalEval.reasons,
            rejects: [],
            message,
            status: "pending_review",
            createdAt: new Date().toISOString(),
          });
          addedReview += 1;
        }
        // One batched Firestore commit per city instead of hundreds of writes.
        if (cityBatch.length && !cancelRef.current) {
          await batchUpsertSniperQueueItems(userId, cityBatch);
        }
      }

      if (!cancelRef.current) {
        if (addedReview === 0 && addedSkipped === 0 && fetchErrorCount > 0) {
          setStatusMsg({
            kind: "error",
            text: `Sniper couldn't load listings (${fetchErrorCount} failed): ${firstFetchError}`,
          });
        } else {
          const errNote =
            fetchErrorCount > 0
              ? ` · ${fetchErrorCount} request(s) failed`
              : "";
          setStatusMsg({
            kind: fetchErrorCount > 0 ? "info" : "ok",
            text: `Sniper finished: ${addedReview} ready for review, ${addedSkipped} skipped (hard sell / not single family / low score)${errNote}.`,
          });
        }
      }
    } catch (err) {
      if (!cancelRef.current) {
        setStatusMsg({
          kind: "error",
          text: err?.message || "Sniper scan failed.",
        });
      }
    } finally {
      if (!cancelRef.current) {
        setRunning(false);
        setProgress("");
      }
    }
  }

  function handleCancelSniper() {
    cancelRef.current = true;
    setRunning(false);
    setProgress("");
    setStatusMsg({
      kind: "info",
      text: "Sniper scan cancelled.",
    });
  }

  async function handleApproveAndSend(item) {
    if (!item || sendingId) return;
    if (remainingToday <= 0) {
      setStatusMsg({
        kind: "error",
        text: `Daily cap reached (${dailyCap} texts/day). Try again tomorrow.`,
      });
      return;
    }
    const body = String(drafts[item.id] ?? item.message ?? "").trim();
    if (!body) return;
    if (!item.agentPhone) {
      setStatusMsg({
        kind: "error",
        text: "This listing has no agent phone number.",
      });
      return;
    }

    setSendingId(item.id);
    setStatusMsg(null);
    try {
      await requestSendSms({
        userId,
        to: item.agentPhone,
        body,
        recordType: "sniper",
        recordId: item.listingId || item.id,
        address: item.address || "",
        contactName: item.agentName || "",
      });
      await updateSniperQueueItem(item.id, {
        status: "sent",
        message: body,
        agentPhoneKey: smsThreadKey(item.agentPhone),
        sentAt: new Date().toISOString(),
      });
      setStatusMsg({
        kind: "ok",
        text: `Sent SMS to ${item.agentName || displayPhone(item.agentPhone)} for ${item.street || item.address}.`,
      });
    } catch (err) {
      setStatusMsg({
        kind: "error",
        text: err?.message || "Could not send SMS.",
      });
    } finally {
      setSendingId("");
    }
  }

  async function handleSkip(item) {
    await updateSniperQueueItem(item.id, {
      status: "skipped",
      rejects: [...(item.rejects || []), "Skipped manually"],
    });
  }

  const visibleItems =
    subTab === "review"
      ? reviewItems
      : subTab === "sent"
        ? sentItems
        : skippedItems;

  return (
    <div className="sniper-panel">
      <div className="sniper-config-card">
        <div className="sniper-config-top">
          <div className="sniper-title">
            <Crosshair size={18} />
            <div>
              <h3>Sniper Outreach · Review Mode</h3>
              <p>
                Single-family only · &gt;{config.minDom} days on market · Cities
                &gt;100,000 pop · Skips hard sells automatically
              </p>
            </div>
          </div>
          <div className="sniper-run-area">
            <span className="sniper-cap-badge" title="Daily SMS limit">
              <ShieldCheck size={14} />
              Sent today: <strong>{sentToday}</strong> / {dailyCap}
            </span>
            {running ? (
              <button
                type="button"
                className="secondary-btn sniper-cancel-btn"
                onClick={handleCancelSniper}
              >
                <XCircle size={14} /> Cancel
              </button>
            ) : (
              <button
                type="button"
                className="primary-btn sniper-run-btn"
                onClick={handleRunSniper}
              >
                <RefreshCw size={14} /> Run Sniper
              </button>
            )}
          </div>
        </div>

        <div className="sniper-controls">
          <div className="sniper-state-pills" role="group" aria-label="States">
            {SNIPER_TARGET_STATES.map((code) => {
              const active = config.states.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  className={`sniper-state-pill${active ? " is-active" : ""}`}
                  onClick={() => toggleState(code)}
                >
                  {code}
                </button>
              );
            })}
            <span className="sniper-note">WA excluded</span>
          </div>

          <label className="sniper-inline-field">
            <span>Min Score</span>
            <input
              type="number"
              min={40}
              max={95}
              value={config.minScore}
              onChange={(e) =>
                patchConfig({
                  minScore: Math.min(
                    95,
                    Math.max(40, Number(e.target.value) || 70),
                  ),
                })
              }
            />
          </label>

          <label className="sniper-inline-field">
            <span>Daily Cap</span>
            <input
              type="number"
              min={1}
              max={50}
              value={config.dailyCap}
              onChange={(e) =>
                patchConfig({
                  dailyCap: Math.min(
                    50,
                    Math.max(1, Number(e.target.value) || 10),
                  ),
                })
              }
            />
          </label>
        </div>

        {progress && <div className="sniper-progress">{progress}</div>}
        {statusMsg && (
          <div className={`sniper-status is-${statusMsg.kind}`}>
            {statusMsg.text}
          </div>
        )}
      </div>

      <div className="sniper-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "review"}
          className={`sniper-subtab${subTab === "review" ? " is-active" : ""}`}
          onClick={() => setSubTab("review")}
        >
          Review Queue ({reviewItems.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "sent"}
          className={`sniper-subtab${subTab === "sent" ? " is-active" : ""}`}
          onClick={() => setSubTab("sent")}
        >
          Sent ({sentItems.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "skipped"}
          className={`sniper-subtab${subTab === "skipped" ? " is-active" : ""}`}
          onClick={() => setSubTab("skipped")}
        >
          Skipped ({skippedItems.length})
        </button>
      </div>

      {visibleItems.length === 0 ? (
        <div className="sniper-empty">
          {subTab === "review"
            ? 'No listings waiting for review yet. Click "Run Sniper" to scan MI, GA, and OH major cities (>100k pop) for 90+ DOM single-family deals.'
            : subTab === "sent"
              ? "No sniper texts sent yet."
              : "No skipped listings logged yet."}
        </div>
      ) : (
        <div className="sniper-list">
          {visibleItems.map((item) => {
            const msgValue = drafts[item.id] ?? item.message ?? "";
            return (
              <article key={item.id} className="sniper-card">
                <div className="sniper-card-head">
                  <div className="sniper-card-main">
                    <span
                      className={`sniper-score${
                        item.status === "skipped" ? " is-low" : ""
                      }`}
                    >
                      {item.score}/100
                    </span>
                    <div>
                      <div className="sniper-address">
                        {item.address || item.street}
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sniper-ext-link"
                            aria-label="Open listing"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <div className="sniper-meta">
                        {item.price > 0 && <span>{money(item.price)}</span>}
                        {item.daysOnMarket > 0 && (
                          <span>{item.daysOnMarket} DOM</span>
                        )}
                        {item.agentName && <span>Agent: {item.agentName}</span>}
                        {item.agentPhone && (
                          <span>{displayPhone(item.agentPhone)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {item.agentPhone && (
                    <button
                      type="button"
                      className="secondary-btn sniper-chat-btn"
                      onClick={() => setChatTarget(item)}
                    >
                      <MessageSquare size={13} /> Chat
                    </button>
                  )}
                </div>

                {item.reasons?.length > 0 && (
                  <div className="sniper-chips">
                    {item.reasons.map((r) => (
                      <span key={r} className="sniper-chip is-good">
                        <CheckCircle2 size={11} /> {r}
                      </span>
                    ))}
                  </div>
                )}

                {item.rejects?.length > 0 && (
                  <div className="sniper-chips">
                    {item.rejects.map((r) => (
                      <span key={r} className="sniper-chip is-bad">
                        <XCircle size={11} /> {r}
                      </span>
                    ))}
                  </div>
                )}

                {subTab === "review" && (
                  <div className="sniper-composer">
                    <textarea
                      rows={2}
                      value={msgValue}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      aria-label={`SMS for ${item.address}`}
                    />
                    <div className="sniper-card-actions">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => handleSkip(item)}
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => handleApproveAndSend(item)}
                        disabled={
                          sendingId === item.id ||
                          remainingToday <= 0 ||
                          !msgValue.trim()
                        }
                      >
                        <Send size={13} />
                        {sendingId === item.id ? "Sending…" : "Approve & Send"}
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "sent" && item.message && (
                  <div className="sniper-sent-preview">{item.message}</div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <SmsChatDrawer
        isOpen={Boolean(chatTarget)}
        onClose={() => setChatTarget(null)}
        phones={chatTarget?.agentPhone ? [chatTarget.agentPhone] : []}
        userId={userId}
        recordType="sniper"
        recordId={chatTarget?.listingId || chatTarget?.id || ""}
        address={chatTarget?.address || ""}
        contactName={chatTarget?.agentName || ""}
      />
    </div>
  );
}

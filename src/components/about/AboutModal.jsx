import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import Modal from "../modal/Modal";
import YweSpinner from "../loader/YweSpinner";
import useMinLoading from "../loader/useMinLoading";
import "./About.css";
import { ABOUT_TEXT } from "../../constants/strings";

export const TECH_DOC_TITLE = ABOUT_TEXT.youWinEstatesCrmTechnicalDocumentation;

// The About window: the technical documentation (docs/TECHNICAL_DOCUMENTATION.md,
// with its diagrams), and a button that downloads it as a PDF. Both come
// from the document in this build, so they're always the current version.
export default function AboutModal({ isOpen, onClose }) {
  const contentRef = useRef(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    setStatus("loading");
    setError("");
    import("./renderTechDoc")
      .then(async ({ renderTechDoc, lastUpdatedOf }) => {
        if (cancelled || !contentRef.current) return;
        setLastUpdated(lastUpdatedOf());
        await renderTechDoc(contentRef.current);
        if (!cancelled) setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || String(err));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // In-page links (#section) scroll the window instead of changing the
  // address.
  function handleContentClick(event) {
    const link = event.target.closest?.('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    const target = contentRef.current?.querySelector(
      `#${CSS.escape(link.getAttribute("href").slice(1))}`,
    );
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleDownload() {
    if (!contentRef.current || progress) return;
    setProgress({ done: 0, total: 0 });
    setError("");
    try {
      const { downloadTechDocPdf } = await import("./techDocPdf");
      await downloadTechDocPdf(contentRef.current, {
        title: TECH_DOC_TITLE,
        lastUpdated,
        onProgress: (done, total) => setProgress({ done, total }),
      });
    } catch (err) {
      setError(ABOUT_TEXT.thePdfCouldntBeMade(err?.message || err));
    } finally {
      setProgress(null);
    }
  }

  const showLoading = useMinLoading(status === "loading");
  const downloadLabel = progress
    ? progress.total
      ? ABOUT_TEXT.makingPdf(progress.done, progress.total)
      : ABOUT_TEXT.makingPdf2
    : ABOUT_TEXT.downloadPdf;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={ABOUT_TEXT.aboutTechnicalDocumentation}
      className="about-modal"
      style={{ width: "min(1040px, 96vw)", maxWidth: "min(1040px, 96vw)" }}
      headerActions={
        <button
          type="button"
          className="primary-btn about-download-btn"
          onClick={handleDownload}
          disabled={status !== "ready" || Boolean(progress)}
        >
          <Download size={16} />
          <span>{downloadLabel}</span>
        </button>
      }
    >
      <div className="about-body">
        {lastUpdated && (
          <p className="about-meta">
            {ABOUT_TEXT.versionOf} {lastUpdated}
            {ABOUT_TEXT.updatedWithEveryNewOrChanged}
          </p>
        )}
        {showLoading && (
          <YweSpinner label={ABOUT_TEXT.loadingTheDocumentation} block />
        )}
        {error && (
          <p className="about-status is-error" role="alert">
            {error}
          </p>
        )}
        <article
          ref={contentRef}
          className="tech-doc"
          onClick={handleContentClick}
          aria-busy={status === "loading"}
        />
      </div>
    </Modal>
  );
}

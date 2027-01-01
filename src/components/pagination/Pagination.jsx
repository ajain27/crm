import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { PAGINATION_TEXT } from "../../constants/strings";

function Pagination({ currentPage, totalPages, setCurrentPage, children }) {
  const handleFirst = () => setCurrentPage(1);
  const handlePrev = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNext = () => setCurrentPage((p) => Math.min(totalPages, p + 1));
  const handleLast = () => setCurrentPage(totalPages);
  const onFirst = currentPage === 1;
  const onLast = currentPage === totalPages;

  return (
    <div className="table-footer pagination-footer">
      <div>{children}</div>

      {totalPages > 1 && (
        <div className="pagination-actions">
          <button
            type="button"
            className="secondary-btn pagination-button"
            disabled={onFirst}
            onClick={handleFirst}
          >
            <ChevronsLeft size={16} />
            <span className="pagination-button-label">
              {PAGINATION_TEXT.first}
            </span>
          </button>
          <button
            type="button"
            className="secondary-btn pagination-button"
            disabled={onFirst}
            onClick={handlePrev}
          >
            <ChevronLeft size={16} />
            <span className="pagination-button-label">
              {PAGINATION_TEXT.prev}
            </span>
          </button>
          <span className="pagination-info">
            {PAGINATION_TEXT.page} {currentPage} {PAGINATION_TEXT.of}{" "}
            {totalPages}
          </span>
          <button
            type="button"
            className="secondary-btn pagination-button"
            disabled={onLast}
            onClick={handleNext}
          >
            <span className="pagination-button-label">
              {PAGINATION_TEXT.next}
            </span>
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="secondary-btn pagination-button"
            disabled={onLast}
            onClick={handleLast}
          >
            <span className="pagination-button-label">
              {PAGINATION_TEXT.last}
            </span>
            <ChevronsRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export default Pagination;

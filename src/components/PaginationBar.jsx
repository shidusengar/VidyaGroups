import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis-left');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

export default function PaginationBar({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 30, 50],
  itemLabel = 'students',
}) {
  if (!totalItems) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(totalItems, startIdx + pageSize);
  const pageTokens = buildPageNumbers(safePage, totalPages);

  return (
    <div className="lms-pagination-bar">
      <div className="lms-pagination-info">
        Showing <strong>{startIdx + 1}–{endIdx}</strong> of <strong>{totalItems}</strong> {itemLabel}
      </div>

      <div className="lms-pagination-controls">
        {onPageSizeChange && (
          <select
            id={`lms-page-size-${itemLabel}`}
            name={`pageSize-${itemLabel}`}
            className="lms-page-size-select"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label={`Items per page for ${itemLabel}`}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / page
              </option>
            ))}
          </select>
        )}

        {totalPages > 1 && (
          <div className="lms-page-buttons">
            <button
              type="button"
              className="lms-page-btn"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} /> Prev
            </button>

            {pageTokens.map((token) =>
              typeof token === 'number' ? (
                <button
                  key={token}
                  type="button"
                  className={`lms-page-btn ${token === safePage ? 'active' : ''}`}
                  onClick={() => onPageChange(token)}
                >
                  {token}
                </button>
              ) : (
                <span key={token} className="lms-page-ellipsis">
                  …
                </span>
              )
            )}

            <button
              type="button"
              className="lms-page-btn"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Next page"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Pagination({ page, pageCount, onChange }) {
  return (
    <nav className="controls" aria-label="Pages">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1}>
        Previous
      </button>
      <span>
        Page {page} of {pageCount}
      </span>
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pageCount}>
        Next
      </button>
    </nav>
  );
}
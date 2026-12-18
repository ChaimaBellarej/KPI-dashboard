// Shared sticky wrapper for the page filter bars (see .react-sticky-filters in app.css).
function StickyFilters({ children }) {
  return <div className="react-sticky-filters">{children}</div>;
}

export default StickyFilters;

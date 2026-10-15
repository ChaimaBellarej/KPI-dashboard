function PageTransition({ pageKey, children }) {
  return <div className="ui-page-transition" key={pageKey}>{children}</div>;
}

export default PageTransition;

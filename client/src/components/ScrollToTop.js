import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// On every pathname change, reset the window scroll to the top. Skips
// search/hash changes so query-param deep-links (e.g. ?freeAgent=1) and
// same-page filter updates don't yank the view.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default ScrollToTop;

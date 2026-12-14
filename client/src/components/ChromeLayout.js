import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import ScoreboardCarousel from './games/ScoreboardCarousel';
import TermsAcceptBanner from './TermsAcceptBanner';
import ActivePollBar from './ActivePollBar';
import SignupBar from './SignupBar';
import PreviewBanner from './PreviewBanner';
import usePrelaunch from '../hooks/usePrelaunch';

function ChromeLayout() {
  const { prelaunch, gated, isAdmin } = usePrelaunch();
  return (
    <>
      {!gated && <ScoreboardCarousel />}
      <Navbar />
      {prelaunch && isAdmin && (
        <PreviewBanner message="Pre-launch mode: visitors only see the interest landing page (preview it at /landing). You see the full site as admin." />
      )}
      <TermsAcceptBanner />
      {!gated && <ActivePollBar />}
      <Outlet />
      <Footer />
      <SignupBar />
    </>
  );
}

export default ChromeLayout;

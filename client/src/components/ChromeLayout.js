import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import ScoreboardCarousel from './games/ScoreboardCarousel';
import TermsAcceptBanner from './TermsAcceptBanner';
import ActivePollBar from './ActivePollBar';
import SignupBar from './SignupBar';

function ChromeLayout() {
  return (
    <>
      <ScoreboardCarousel />
      <Navbar />
      <TermsAcceptBanner />
      <ActivePollBar />
      <Outlet />
      <Footer />
      <SignupBar />
    </>
  );
}

export default ChromeLayout;

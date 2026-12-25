import { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import EnquiryModal from './components/EnquiryModal';
import CookieConsent from './components/CookieConsent';
import MobileContactStrip from './components/MobileContactStrip';
import ChatbotWidget from './components/ChatbotWidget';
import { trackVisit } from './services/analytics';
import { motion, AnimatePresence } from 'framer-motion';

// Lazy-loaded Page Imports for code-splitting (SEO performance)
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const RcsMessaging = lazy(() => import('./pages/RcsMessaging'));
const ElectionSms = lazy(() => import('./pages/ElectionSms'));
const WebDev = lazy(() => import('./pages/WebDev'));
const WhatsappMarketing = lazy(() => import('./pages/WhatsappMarketing'));
const DigitalMarketing = lazy(() => import('./pages/DigitalMarketing'));
const SmsMarketing = lazy(() => import('./pages/SmsMarketing'));
const WhatsappApi = lazy(() => import('./pages/WhatsappApi'));
const VoiceCall = lazy(() => import('./pages/VoiceCall'));
const TermsConditions = lazy(() => import('./pages/TermsConditions'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Careers = lazy(() => import('./pages/Careers'));
const Projects = lazy(() => import('./pages/Projects'));
const ThankYou = lazy(() => import('./pages/ThankYou'));
const Admin = lazy(() => import('./pages/Admin'));

// Premium, minimal loading spinner fallback matching the site theme
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh] bg-brand-cream-light">
    <div className="w-8 h-8 border-3 border-brand-orange border-t-transparent rounded-full animate-spin"></div>
  </div>
);


/** Inner component so useLocation is available inside Router */
function AppContent() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith('/admin')) return;
    // Track page view on every route change (self-hosted, privacy-safe)
    trackVisit(location.pathname);
  }, [location.pathname]);

  return null; // renders nothing — just tracks
}

export default function App() {
  const [redirectUrl, setRedirectUrl] = useState(null);

  useEffect(() => {
    const handleLinkClick = (e) => {
      const anchor = e.target.closest('a');
      if (anchor && anchor.href && anchor.href.includes('waba.advaitdigital.co.in/register')) {
        e.preventDefault();
        setRedirectUrl(anchor.href);
      }
    };
    document.addEventListener('click', handleLinkClick);
    return () => document.removeEventListener('click', handleLinkClick);
  }, []);

  useEffect(() => {
    if (redirectUrl) {
      const timer = setTimeout(() => {
        window.location.href = redirectUrl;
      }, 1500); // Redirect after 1.5 seconds to let the transition play fully
      return () => clearTimeout(timer);
    }
  }, [redirectUrl]);

  return (
    <Router>
      <AppContent />
      <ScrollToTop />
      <Routes>
        {/* ── Admin CMS Panel (standalone, no main layout) ── */}
        <Route path="/admin" element={
          <Suspense fallback={<PageLoader />}>
            <Admin />
          </Suspense>
        } />

        {/* ── Public Website ── */}
        <Route path="/*" element={
          <div className="flex flex-col min-h-screen bg-brand-cream-light font-sans text-brand-charcoal antialiased">
            {/* Navigation Header */}
            <Navbar />
            
            {/* Main Content Area */}
            <main className="flex-grow">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/terms-and-conditions" element={<TermsConditions />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/pricing" element={<Pricing />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/careers" element={<Careers />} />
                  <Route path="/thank-you" element={<ThankYou />} />
                  
                  {/* 8 Digital Services Routes */}
                  <Route path="/services/rcs" element={<RcsMessaging />} />
                  <Route path="/services/election-sms" element={<ElectionSms />} />
                  <Route path="/services/web-dev" element={<WebDev />} />
                  <Route path="/services/whatsapp-marketing" element={<WhatsappMarketing />} />
                  <Route path="/services/digital-marketing" element={<DigitalMarketing />} />
                  <Route path="/services/sms-marketing" element={<SmsMarketing />} />
                  <Route path="/services/whatsapp-api" element={<WhatsappApi />} />
                  <Route path="/services/voice-call" element={<VoiceCall />} />
                </Routes>
              </Suspense>
            </main>
        
            {/* Footer */}
            <Footer />

            {/* Mobile Sticky Contact Strip (Call on Left, WhatsApp on Right) */}
            <MobileContactStrip />

            {/* Cookie Consent Banner */}
            <CookieConsent />

            {/* Enquiry Modal Popup */}
            <EnquiryModal />

            {/* Advait AI Floating Chatbot */}
            <ChatbotWidget />
          </div>
        } />
      </Routes>

      {/* Full-screen Redirect Transition Overlay */}
      <AnimatePresence>
        {redirectUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-brand-charcoal text-white px-4"
          >
            {/* Soft pulsing glow gradient */}
            <div className="absolute inset-0 bg-gradient-to-tr from-brand-orange/5 via-transparent to-brand-orange/5 animate-pulse"></div>

            <div className="relative z-10 flex flex-col items-center space-y-6 text-center">
              {/* Pulsing brand icon */}
              <motion.div
                animate={{ 
                  scale: [1, 1.06, 1],
                  rotate: [0, 3, -3, 0]
                }}
                transition={{ 
                  repeat: Infinity,
                  duration: 2,
                  ease: "easeInOut"
                }}
                className="w-20 h-20 rounded-2xl bg-white flex items-center justify-center shadow-lg border border-white/10"
              >
                <img 
                  src="/favicon.png" 
                  alt="Advait Digital Icon" 
                  className="w-16 h-16 object-contain rounded-xl" 
                />
              </motion.div>

              {/* Transition Copy */}
              <div className="space-y-2">
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-white tracking-wide">
                  Connecting to Advait Digital Portal
                </h3>
                <p className="text-[#E5E4DE]/60 text-xs sm:text-sm font-medium">
                  Setting up your registration workspace...
                </p>
              </div>

              {/* Progress Indicator */}
              <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 1.4, ease: "easeInOut" }}
                  className="h-full bg-brand-orange rounded-full"
                ></motion.div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Router>
  );
}

import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import SEOHead from '../components/SEOHead';

export default function ThankYou() {
  const location = useLocation();
  const navigate = useNavigate();

  // Retrieve submitted lead info passed from form (if available)
  const leadState = location.state || {};
  const customerName = leadState.name || '';
  const selectedService = leadState.service || 'our digital communication services';
  const contactPhone = leadState.phone || '';

  // 10-Second Auto Redirect State
  const TOTAL_SECONDS = 10;
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [isPaused, setIsPaused] = useState(false);

  // Push GTM / Google Ads Conversion Event
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'conversion_lead_submitted',
        service_selected: selectedService,
        customer_name: customerName || undefined,
        page_path: '/thank-you',
        timestamp: new Date().toISOString(),
      });
    }
  }, [selectedService, customerName]);

  // Countdown timer effect
  useEffect(() => {
    if (isPaused) return;

    if (secondsLeft <= 0) {
      navigate('/');
      return;
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [secondsLeft, isPaused, navigate]);

  const progressPercentage = ((TOTAL_SECONDS - secondsLeft) / TOTAL_SECONDS) * 100;

  return (
    <>
      <SEOHead
        title="Thank You for Contacting Us"
        description="Thank you for submitting your enquiry to Advait Digital. Our team will connect with you shortly."
        robots="noindex, nofollow"
      />

      <section className="relative min-h-[calc(100vh-6rem)] flex items-center justify-center pt-28 pb-12 sm:pt-32 sm:pb-16 px-4 sm:px-6 lg:px-8 overflow-hidden bg-brand-cream-light">
        {/* Decorative Background Glows */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-brand-orange/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-60 h-60 bg-brand-yellow/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative w-full max-w-xl mx-auto">
          {/* Main Card */}
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="glass-card rounded-3xl p-6 sm:p-8 shadow-xl border border-brand-charcoal/10 bg-white/95 backdrop-blur-xl text-center relative overflow-hidden"
          >
            {/* Top Orange Gradient Accent Line */}
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-brand-orange via-brand-yellow to-brand-orange" />

            {/* Success Icon */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.15, type: 'spring', stiffness: 220, damping: 16 }}
              className="w-16 h-16 sm:w-18 sm:h-18 mx-auto rounded-full bg-emerald-500/15 border-2 border-emerald-500/30 flex items-center justify-center shadow-md shadow-emerald-500/10 mb-4"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                <svg className="w-6 h-6 sm:w-7 sm:h-7" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </motion.div>

            {/* Status Text */}
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600 mb-2">
              Enquiry Received Successfully
            </p>

            {/* Main Title */}
            <h1 className="text-2xl sm:text-3xl font-black text-brand-charcoal tracking-tight">
              Thank You{customerName ? `, ${customerName}` : ''}!
            </h1>

            {/* Professional Message with Service Acknowledgment */}
            <p className="mt-2.5 text-sm sm:text-base text-brand-charcoal-light/85 leading-relaxed max-w-xl mx-auto">
              Thank you for contacting <strong className="text-brand-charcoal font-bold">Advait Digital</strong> regarding{' '}
              <span className="text-brand-orange font-bold text-base sm:text-lg whitespace-nowrap">
                {selectedService}
              </span>
              .
            </p>

            <p className="mt-1.5 text-xs sm:text-sm text-brand-charcoal-light/70 max-w-md mx-auto">
              Our enterprise communication team has received your request and will connect with you
              {contactPhone ? (
                <> on <strong className="text-brand-charcoal font-semibold">{contactPhone}</strong></>
              ) : ''}{' '}
              shortly with tailored campaign solutions and live platform demos.
            </p>

            {/* 10-Second Auto-Redirect Progress Bar */}
            <div className="mt-6 pt-5 border-t border-brand-charcoal/10">
              <div className="flex items-center justify-between text-xs text-brand-charcoal/60 mb-2">
                <span>
                  {isPaused ? (
                    <strong className="text-brand-orange font-semibold">Auto-redirect paused</strong>
                  ) : (
                    <>
                      Redirecting to Home in <strong className="text-brand-charcoal font-bold">{secondsLeft}s</strong>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setIsPaused(!isPaused)}
                  className="text-xs text-brand-orange hover:underline font-semibold cursor-pointer"
                >
                  {isPaused ? 'Resume countdown' : 'Pause'}
                </button>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-brand-charcoal/10 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-brand-orange h-full transition-all duration-1000 ease-linear rounded-full"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-orange hover:bg-brand-orange/90 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-orange/20 transition active:scale-95 cursor-pointer"
              >
                ← Return to Home Now
              </button>
              <Link
                to="/pricing"
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-brand-charcoal/20 text-brand-charcoal hover:bg-brand-charcoal/5 font-bold text-xs sm:text-sm transition text-center cursor-pointer"
              >
                View Plans & Pricing
              </Link>
            </div>

            {/* Immediate Help Footer */}
            <p className="mt-5 text-[11px] text-brand-charcoal/50">
              Need immediate support?{' '}
              <a
                href="https://wa.me/919921968968"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-orange font-bold hover:underline"
              >
                Chat on WhatsApp
              </a>{' '}
              or call{' '}
              <a href="tel:+918282982829" className="text-brand-charcoal font-bold hover:underline">
                +91 82829 82829
              </a>
            </p>
          </motion.div>
        </div>
      </section>
    </>
  );
}

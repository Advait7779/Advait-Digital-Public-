import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle, Spinner, ArrowRight } from '@phosphor-icons/react';
import { submitLead } from '../services/api';
import { ENQUIRY_SERVICES, INPUT_CLASS, ServiceSelect } from './EnquiryFormShared';

export default function EnquiryModal() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    service: 'election_sms',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Auto-open 15 seconds after initial site load / page refresh (after chatbot intro)
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 15000);
    return () => clearTimeout(timer);
  }, []);

  // Global custom event trigger if any CTA clicks request opening it
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-enquiry-modal', handleOpen);
    return () => window.removeEventListener('open-enquiry-modal', handleOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSelectService = (val) => {
    setFormData((prev) => ({ ...prev, service: val }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMsg('Please enter your full name');
      return;
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
      setErrorMsg('Please enter a valid email address');
      return;
    }
    if (!formData.service) {
      setErrorMsg('Please select a service');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    const selectedServiceLabel =
      ENQUIRY_SERVICES.find((s) => s.value === formData.service)?.label || formData.service;
    const submittedLead = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      service: selectedServiceLabel,
    };

    try {
      await submitLead({
        ...submittedLead,
        sourceForm: 'Popup Free Demo Modal',
      });

      setIsSuccess(true);

      setTimeout(() => {
        setIsSuccess(false);
        setIsOpen(false);
        setFormData({ name: '', phone: '', email: '', service: 'election_sms' });
        navigate('/thank-you', {
          state: {
            name: submittedLead.name,
            service: submittedLead.service,
            phone: submittedLead.phone,
          },
        });
      }, 700);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to submit your request right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          animate={{ opacity: 1, backdropFilter: 'blur(8px)' }}
          exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[3000] flex items-start justify-center overflow-y-auto bg-black/60 px-3 py-4 backdrop-blur-md sm:items-center sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{
              type: 'spring',
              stiffness: 340,
              damping: 28,
              mass: 0.85,
            }}
            className="relative my-auto max-h-[calc(100vh-2rem)] w-full max-w-[min(94vw,420px)] overflow-y-auto rounded-2xl border border-brand-charcoal/5 bg-white text-[#2c2927] shadow-[0_30px_75px_-15px_rgba(20,18,16,0.34)] sm:max-h-[calc(100vh-3rem)]"
          >
            {isSuccess ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="px-6 py-12 text-center space-y-3"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle size={36} weight="fill" />
                </div>
                <h4 className="text-xl font-bold font-serif text-[#2c2927]">Request Received</h4>
                <p className="text-xs sm:text-sm text-neutral-500 font-medium max-w-xs mx-auto leading-relaxed">
                  Thank you, <span className="font-semibold text-[#2c2927]">{formData.name}</span>. Redirecting you now...
                </p>
              </motion.div>
            ) : (
              <div className="p-6 sm:p-8 space-y-5">
                {/* Minimal Editorial Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src="/favicon.png"
                      alt="Advait Digital"
                      className="w-9 h-9 rounded-xl object-cover border border-neutral-200/80 shrink-0 mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <h3 className="text-lg sm:text-xl font-bold font-serif text-[#2c2927] tracking-tight leading-snug">
                        Get a Free Demo
                      </h3>
                      <p className="text-xs text-neutral-500 font-medium leading-relaxed">
                        Share your details and our specialist will connect shortly.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleClose}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-neutral-100 hover:text-[#2c2927]"
                    aria-label="Close form"
                  >
                    <X size={18} weight="bold" />
                  </button>
                </div>

                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium"
                  >
                    {errorMsg}
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 text-left">
                  <div>
                    <label className="block text-xs font-semibold text-[#2c2927] mb-1.5">
                      Full name <span className="text-[#f36308]">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Rahul Sharma"
                      required
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2c2927] mb-1.5">
                      Mobile number <span className="text-[#f36308]">*</span>
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      required
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2c2927] mb-1.5">
                      Email address <span className="text-[#f36308]">*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@company.com"
                      required
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2c2927] mb-1.5">
                      Service interested in <span className="text-[#f36308]">*</span>
                    </label>
                    <ServiceSelect
                      value={formData.service}
                      onChange={handleSelectService}
                      direction="up"
                    />
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full bg-[#2c2927] hover:bg-[#f36308] active:scale-[0.99] text-white font-semibold text-xs sm:text-sm py-3.5 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 shadow-[0_8px_20px_-6px_rgba(44,41,39,0.35)] hover:shadow-[0_10px_24px_-6px_rgba(243,99,8,0.4)] disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <>
                          <Spinner size={18} className="animate-spin" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <span>Request Free Demo</span>
                          <ArrowRight size={16} weight="bold" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

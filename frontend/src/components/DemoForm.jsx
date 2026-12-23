import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, CheckCircle, Spinner } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { submitLead } from '../services/api';
import {
  ENQUIRY_SERVICES,
  INPUT_CLASS,
  INPUT_ERROR_CLASS,
  ServiceSelect,
} from './EnquiryFormShared';

export default function DemoForm({ defaultService = '' }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    service: defaultService,
    message: '',
    consent: false,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [errors, setErrors] = useState({});

  const handleSelectService = (val) => {
    setFormData((prev) => ({ ...prev, service: val }));
    if (errors.service) {
      setErrors((prev) => ({ ...prev, service: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.phone.trim()) {
      newErrors.phone = 'Mobile number is required';
    } else if (!/^\+?([0-9]{2})?[-. ]?([0-9]{10})$/.test(formData.phone.replace(/[\s-]/g, ''))) {
      newErrors.phone = 'Please enter a valid 10-digit mobile number';
    }
    if (formData.email && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (!formData.service) newErrors.service = 'Please select a service';
    if (!formData.consent) newErrors.consent = 'You must authorize notifications and agree to terms';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    setFormData((prev) => ({ ...prev, [name]: val }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitError('');
    setIsSubmitting(true);

    const serviceLabel =
      ENQUIRY_SERVICES.find((s) => s.value === formData.service)?.label || formData.service;
    const submittedLead = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      service: serviceLabel,
    };

    try {
      await submitLead({
        ...submittedLead,
        email: submittedLead.email || 'Not provided',
        message: formData.message.trim() || 'No message provided',
        sourceForm: 'Demo Request Form (Contact Section)',
      });

      setIsSuccess(true);

      setFormData({
        name: '',
        phone: '',
        email: '',
        service: defaultService,
        message: '',
        consent: false,
      });

      setTimeout(() => {
        navigate('/thank-you', {
          state: {
            name: submittedLead.name,
            service: submittedLead.service,
            phone: submittedLead.phone,
          },
        });
      }, 700);
    } catch (err) {
      setSubmitError(err.message || 'Unable to submit your request right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-brand-charcoal/5 shadow-[0_24px_60px_-15px_rgba(24,22,20,0.1)] p-6 sm:p-9 max-w-xl mx-auto">
      <AnimatePresence mode="wait">
        {!isSuccess ? (
          <motion.form
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onSubmit={handleSubmit}
            className="space-y-6"
          >
            {/* Clean Editorial Header */}
            <div className="space-y-1.5">
              <h3 className="text-2xl font-bold font-serif text-[#2c2927] tracking-tight">
                Request a Free Demo
              </h3>
              <p className="text-neutral-500 text-xs sm:text-sm font-medium leading-relaxed">
                Fill out your details below and our specialists will connect with you shortly.
              </p>
            </div>

            <div className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-[#2c2927] mb-1.5" htmlFor="name">
                  Full name <span className="text-[#f36308]">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Rahul Sharma"
                  className={errors.name ? INPUT_ERROR_CLASS : INPUT_CLASS}
                />
                {errors.name && <p className="text-[#f36308] text-xs font-medium mt-1">{errors.name}</p>}
              </div>

              {/* Mobile & Email Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#2c2927] mb-1.5" htmlFor="phone">
                    Mobile number <span className="text-[#f36308]">*</span>
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="10-digit mobile no"
                    className={errors.phone ? INPUT_ERROR_CLASS : INPUT_CLASS}
                  />
                  {errors.phone && <p className="text-[#f36308] text-xs font-medium mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2c2927] mb-1.5" htmlFor="email">
                    Email address
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@company.com"
                    className={errors.email ? INPUT_ERROR_CLASS : INPUT_CLASS}
                  />
                  {errors.email && <p className="text-[#f36308] text-xs font-medium mt-1">{errors.email}</p>}
                </div>
              </div>

              {/* Service Select */}
              <div>
                <label className="block text-xs font-semibold text-[#2c2927] mb-1.5" htmlFor="service">
                  Service interested in <span className="text-[#f36308]">*</span>
                </label>
                <ServiceSelect
                  value={formData.service}
                  onChange={handleSelectService}
                  placeholder="Select a service"
                  direction="down"
                  hasError={Boolean(errors.service)}
                  allowClear
                />
                {errors.service && <p className="text-[#f36308] text-xs font-medium mt-1">{errors.service}</p>}
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold text-[#2c2927] mb-1.5" htmlFor="message">
                  Message or requirements
                </label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Tell us about your campaign goals or estimated volume..."
                  className={`${INPUT_CLASS} resize-none`}
                />
              </div>

              {/* Consent Checkbox */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="consent"
                    name="consent"
                    checked={formData.consent}
                    onChange={handleChange}
                    className="mt-0.5 h-4 w-4 rounded accent-[#2c2927] border-neutral-300 cursor-pointer shrink-0"
                  />
                  <label htmlFor="consent" className="text-[11px] sm:text-xs text-neutral-500 leading-relaxed select-none cursor-pointer">
                    I hereby authorise to send notifications on SMS/Messages/WhatsApp/Promotional/RCS/Information Messages by clicking Sign Up, you agree to our{' '}
                    <Link to="/terms-and-conditions" className="text-[#f36308] hover:underline font-semibold">
                      Terms of Services
                    </Link>{' '}
                    and that you have read our{' '}
                    <span className="whitespace-nowrap">
                      <Link to="/privacy-policy" className="text-[#f36308] hover:underline font-semibold">
                        Privacy Policy
                      </Link>
                      .<span className="text-[#f36308] font-bold"> *</span>
                    </span>
                  </label>
                </div>
                {errors.consent && <p className="text-[#f36308] text-xs font-medium">{errors.consent}</p>}
              </div>
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs text-center font-medium">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#2c2927] hover:bg-[#f36308] active:scale-[0.99] text-white font-semibold py-3.5 px-6 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_20px_-6px_rgba(44,41,39,0.35)] hover:shadow-[0_10px_24px_-6px_rgba(243,99,8,0.4)] disabled:opacity-60 text-xs sm:text-sm"
            >
              {isSubmitting ? (
                <>
                  <Spinner className="animate-spin h-5 w-5" />
                  <span>Sending Request...</span>
                </>
              ) : (
                <>
                  <span>Submit Request</span>
                  <ArrowRight size={16} weight="bold" />
                </>
              )}
            </button>
          </motion.form>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center text-center py-12 space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle size={38} weight="fill" />
            </div>
            <h3 className="text-2xl font-bold font-serif text-[#2c2927]">Demo Request Submitted</h3>
            <p className="text-neutral-500 text-sm max-w-sm">
              Thank you for requesting a demo. Redirecting you now...
            </p>
            <button
              onClick={() => setIsSuccess(false)}
              className="text-[#f36308] hover:text-[#2c2927] font-semibold text-xs transition duration-200 mt-2 cursor-pointer"
            >
              Submit Another Request
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CaretDown, Check } from '@phosphor-icons/react';

export const ENQUIRY_SERVICES = [
  { value: 'rcs', label: 'Rich Communication Service (RCS)' },
  { value: 'election_sms', label: 'Bulk SMS for Election' },
  { value: 'web_dev', label: 'Website Design & Development' },
  { value: 'whatsapp_marketing', label: 'WhatsApp Marketing Services' },
  { value: 'digital_marketing', label: 'Digital Marketing Services' },
  { value: 'sms_marketing', label: 'SMS Marketing Services' },
  { value: 'voice_call', label: 'Voice Call Services' },
];

export const INPUT_CLASS =
  'w-full px-3.5 py-2.5 sm:py-3 rounded-xl bg-white border border-neutral-200/90 text-xs sm:text-sm font-medium text-[#2c2927] placeholder:text-neutral-400 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-neutral-300 focus:outline-none focus:border-[#2c2927] focus:ring-4 focus:ring-[#2c2927]/8';

export const INPUT_ERROR_CLASS =
  'w-full px-3.5 py-2.5 sm:py-3 rounded-xl bg-orange-50/30 border border-[#f36308] text-xs sm:text-sm font-medium text-[#2c2927] placeholder:text-neutral-400 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 focus:outline-none focus:bg-white focus:ring-4 focus:ring-[#f36308]/12';

export function ServiceSelect({
  value,
  onChange,
  options = ENQUIRY_SERVICES,
  placeholder = 'Select a service',
  direction = 'down',
  hasError = false,
  allowClear = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((opt) => opt.value === value);
  const openUpward = direction === 'up';

  const handlePick = (nextValue) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 sm:py-3 rounded-xl border text-left flex items-center justify-between gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 text-xs sm:text-sm cursor-pointer focus:outline-none ${
          isOpen
            ? 'border-[#2c2927] ring-4 ring-[#2c2927]/8 bg-white'
            : hasError
              ? 'border-[#f36308] bg-orange-50/30'
              : 'border-neutral-200/90 bg-white hover:border-neutral-300'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption ? 'font-medium text-[#2c2927]' : 'font-normal text-neutral-400'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <CaretDown
          size={15}
          weight="bold"
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#2c2927]' : 'text-neutral-400'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-30 cursor-default"
          onClick={() => setIsOpen(false)}
        />
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className={`absolute left-0 z-50 w-full bg-white border border-neutral-200/90 rounded-xl shadow-[0_18px_40px_-10px_rgba(0,0,0,0.16)] max-h-56 overflow-y-auto ${
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <div className="p-1.5 space-y-0.5">
              {allowClear && (
                <button
                  type="button"
                  onClick={() => handlePick('')}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs sm:text-sm text-neutral-400 hover:bg-neutral-50 hover:text-neutral-700 transition-colors cursor-pointer font-medium"
                >
                  Select a service
                </button>
              )}
              {options.map((item) => {
                const isSelected = value === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handlePick(item.value)}
                    className={`w-full px-3 py-2.5 rounded-lg text-left text-xs sm:text-sm transition-colors duration-150 flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#2c2927]/5 text-[#2c2927] font-semibold'
                        : 'text-neutral-700 font-medium hover:bg-neutral-50 hover:text-[#f36308]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {isSelected && <Check size={15} weight="bold" className="text-[#f36308] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

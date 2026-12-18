import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from '@phosphor-icons/react';

export default function ServiceCard({ service, index }) {
  const { title, description, path, image } = service;
  const cardNumber = String(index + 1).padStart(2, '0');

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ type: 'spring', stiffness: 220, damping: 22, delay: index * 0.03 }}
      className="h-full"
    >
      <Link
        to={path}
        className="relative bg-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between group border border-neutral-200/85 shadow-[0_12px_32px_-12px_rgba(28,25,26,0.1)] hover:shadow-[0_24px_48px_-14px_rgba(28,25,26,0.18)] hover:border-[#1c191a]/30 hover:-translate-y-1.5 transition-all duration-300 ease-out overflow-hidden h-full cursor-pointer"
      >
        <div className="flex flex-col flex-grow">
          {/* Clean White/Warm Stage with Black & Orange Accent */}
          <div className="relative w-full h-40 bg-[#fbfbf7] border border-neutral-200/70 flex items-center justify-center rounded-xl mb-5 overflow-hidden select-none">
            <span
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#1c191a] text-[#f36308] text-[10px] font-bold tracking-widest shadow-xs"
            >
              {cardNumber}
            </span>
            <span className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#f36308] group-hover:scale-125 transition-transform duration-200" />

            {image ? (
              <img
                src={image}
                alt={title}
                className="max-w-full max-h-full object-contain p-5 transform group-hover:scale-105 group-hover:-translate-y-0.5 transition-all duration-300 ease-out"
                loading="lazy"
              />
            ) : (
              <div className="text-neutral-400 text-xs">No Illustration</div>
            )}
          </div>

          <h3 className="text-[17px] sm:text-lg font-bold text-[#1c191a] mb-2.5 group-hover:text-[#f36308] transition-colors duration-200 font-serif leading-snug">
            {title}
          </h3>

          <p className="text-neutral-600 text-xs sm:text-[13px] leading-relaxed mb-5 font-medium flex-grow">
            {description}
          </p>
        </div>

        {/* Sleek Orange + White + Black Footer Button */}
        <div className="mt-auto pt-3 border-t border-neutral-100">
          <div className="w-full px-3.5 py-2.5 rounded-xl bg-[#f36308] group-hover:bg-[#1c191a] text-white flex items-center justify-between transition-colors duration-200 shadow-xs">
            <span className="text-xs font-semibold tracking-wide">
              Explore Service
            </span>
            <span className="w-6 h-6 rounded-full bg-white text-[#f36308] group-hover:bg-[#f36308] group-hover:text-white flex items-center justify-center transition-colors duration-200 shrink-0">
              <ArrowRight
                size={12}
                weight="bold"
                className="transform group-hover:translate-x-0.5 transition-transform duration-200"
              />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

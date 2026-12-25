import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  ArrowRight,
  Buildings,
  CarProfile,
  Desktop,
  Factory,
  Globe,
  Scales,
  ShieldCheck,
  ShoppingBag,
  Sparkle,
  SquaresFour,
  Storefront,
  UsersThree,
  WhatsappLogo,
} from '@phosphor-icons/react';
import SEOHead from '../components/SEOHead';

const PROJECTS = [
  {
    id: 'waba-suite',
    name: 'Advait Digital Business Suite',
    client: 'Advait Digital Cloud Platform',
    domain: 'waba.advaitdigital.co.in',
    url: 'https://waba.advaitdigital.co.in/',
    category: 'SaaS & Portals',
    icon: WhatsappLogo,
    iconStyle: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
    description:
      'All-in-one WhatsApp Business API and multi-channel messaging portal. Enables businesses to manage verified templates, automated chatbots, broadcast campaigns, shared team inboxes, and live API integrations.',
    highlights: ['Meta Cloud API', 'Broadcast Engine', 'Shared Inbox', 'Developer APIs'],
  },
  {
    id: 'screen-advait',
    name: 'ScreenAdvait SaaS Platform',
    client: 'ScreenAdvait Workforce Suite',
    domain: 'screen.advaitdigital.co.in',
    url: 'https://screen.advaitdigital.co.in/',
    category: 'SaaS & Portals',
    icon: Desktop,
    iconStyle: 'text-indigo-600 bg-indigo-50 border-indigo-200/70',
    description:
      'Enterprise employee productivity and screenshot monitoring SaaS platform combining a public marketing portal, Razorpay subscription checkout, Customer & Admin web dashboards, and a Windows Electron desktop agent.',
    highlights: ['React 19', 'NestJS & Prisma', 'Electron Agent', 'Razorpay'],
  },
  {
    id: 'shop-advait',
    name: 'ShopAdvait E-Commerce Storefront',
    client: 'Advait Teleservices Pvt. Ltd.',
    domain: 'shop.advaitteleservices.com',
    url: 'https://shop.advaitteleservices.com/',
    category: 'E-Commerce',
    icon: ShoppingBag,
    iconStyle: 'text-orange-600 bg-orange-50 border-orange-200/70',
    description:
      'Full-stack GPS trackers, dashcams, and security hardware e-commerce platform featuring a mobile-first storefront, customer OTP portal, SIM plan selection, Razorpay checkout, and an admin order/catalog console.',
    highlights: ['React + TypeScript', 'Prisma & PostgreSQL', 'Razorpay', 'Admin Panel'],
  },
  {
    id: 'enke-global',
    name: 'ENKEglobal Industrial E-Commerce & CMS',
    client: 'eNKe Global Enterprises (Nigeria)',
    domain: 'enke-global.com',
    url: 'https://enke-global.com/',
    category: 'E-Commerce',
    icon: Factory,
    iconStyle: 'text-amber-700 bg-amber-50 border-amber-200/70',
    description:
      'International industrial equipment catalogue and admin CMS platform built with a custom backend API, multi-sheet Excel product importer with embedded images, server-side search filtering, and admin inventory portal.',
    highlights: ['React + TypeScript', 'Express & PostgreSQL', 'ExcelJS Importer', 'Admin CMS'],
  },
  {
    id: 'service-crm',
    name: 'Service Management CRM',
    client: 'KG Software & Enterprise Operations',
    domain: 'crm.advaitdigital.co.in',
    url: 'https://crm.advaitdigital.co.in/',
    category: 'Web Apps & CRMs',
    icon: UsersThree,
    iconStyle: 'text-blue-600 bg-blue-50 border-blue-200/70',
    description:
      'Integrated 15-module Service & CRM platform covering Leads, Customers, Installations, Tickets, Quotations, Renewals, Inventory, Tasks, Accounts, and Reports with real-time team chat and SMS/WhatsApp webhooks.',
    highlights: ['15 CRM Modules', 'Socket.IO Chat', 'Webhook Automation', 'Mobile App'],
  },
  {
    id: 'advocate-management',
    name: 'Advocate Management System',
    client: 'Legal Practice & Law Firm Suite',
    domain: 'advocate.advaitdigital.co.in',
    url: 'https://advocate.advaitdigital.co.in/',
    category: 'Web Apps & CRMs',
    icon: Scales,
    iconStyle: 'text-slate-700 bg-slate-100 border-slate-200/80',
    description:
      'Full-stack legal practice management web application featuring real-time Socket.IO updates, multi-factor JWT authentication, case & hearing workflows, and automated client notifications.',
    highlights: ['React & Vite', 'Socket.IO', 'MFA Security', 'Express API'],
  },
  {
    id: 'chamber-enquiry-admin',
    name: 'Advocate Desk — Chamber Admin Portal',
    client: 'Adv. Balasaheb Thopate',
    domain: 'enquiryadmin.advaitdigital.co.in',
    url: 'https://enquiryadmin.advaitdigital.co.in/',
    category: 'Web Apps & CRMs',
    icon: Scales,
    iconStyle: 'text-rose-600 bg-rose-50 border-rose-200/70',
    description:
      'Legal client intake and fees management admin portal paired with an Android intake app. Supports register search, lawyer task assignment, date-wise fees ledgers, SMS alerts, and one-click CSV reporting.',
    highlights: ['Client Intake CRM', 'Fees Ledger', 'SMS Alerts', 'Prisma & PostgreSQL'],
  },
  {
    id: 'kavach-safety',
    name: 'Kavach Home Safety & Billing CRM',
    client: 'Kavach Home Safety (Pune)',
    domain: 'kavachinvisiblesaftygrill.com',
    url: 'https://kavachinvisiblesaftygrill.com/',
    category: 'Web Apps & CRMs',
    icon: ShieldCheck,
    iconStyle: 'text-teal-600 bg-teal-50 border-teal-200/70',
    description:
      'Invisible safety grill and mosquito net business website paired with an Admin Billing & Estimate CRM that generates branded PDF quotes and bills with amount-in-words and direct WhatsApp document sharing.',
    highlights: ['Public Website', 'PDF Estimate CRM', 'WhatsApp Sharing', 'PostgreSQL'],
  },
  {
    id: 'jagtap-travels',
    name: 'Jagtap Travels Website & Corporate CRM',
    client: 'Jagtap Tours & Travels',
    domain: 'jagtaptravels.com',
    url: 'https://jagtaptravels.com/',
    category: 'Web Apps & CRMs',
    icon: CarProfile,
    iconStyle: 'text-sky-600 bg-sky-50 border-sky-200/70',
    description:
      'Public fleet booking website unified with a corporate travel CRM featuring automated quotation and invoice PDF templates, recurring monthly corporate billing, payment tracking, and company ledger summaries.',
    highlights: ['Fleet Showcase', 'PDF Invoicing', 'Recurring Billing', 'Corporate CRM'],
  },
  {
    id: 'swara-travels',
    name: 'Swara Tours & Travels',
    client: 'Swara Tours & Travels (Pune)',
    domain: 'swaratoursandtravels.com',
    url: 'https://swaratoursandtravels.com/',
    category: 'Business Websites',
    icon: CarProfile,
    iconStyle: 'text-orange-600 bg-orange-50 border-orange-200/70',
    description:
      'High-speed SSG-prerendered Pune Tempo Traveller, Force Urbania, bus, and car rental website showcasing fleet interiors, curated Goa & Konkan tour packages, a 10-card review slider, and image SEO.',
    highlights: ['SSG Prerendered', 'Fleet Gallery', 'Tour Packages', 'Technical SEO'],
  },
  {
    id: 'aditi-travels',
    name: 'Aditi Tours & Travels',
    client: 'Aditi Tours & Travels (Pune)',
    domain: 'www.adititoursandtravels.com',
    url: 'https://www.adititoursandtravels.com/',
    category: 'Business Websites',
    icon: CarProfile,
    iconStyle: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
    description:
      'Multi-page responsive cab, Tempo Traveller, and luxury bus rental portal for Pune local and outstation journeys with interactive Flatpickr booking calendars, carousels, and direct WhatsApp enquiry flows.',
    highlights: ['8-Page Responsive', 'Booking Calendar', 'WhatsApp Flow', 'Fleet Showcase'],
  },
  {
    id: 'sm-properties',
    name: 'SM Properties Real Estate Portal',
    client: 'SM Properties (Pune)',
    domain: 'smpropertiespune.in',
    url: 'https://smpropertiespune.in/',
    category: 'Business Websites',
    icon: Buildings,
    iconStyle: 'text-indigo-600 bg-indigo-50 border-indigo-200/70',
    description:
      'Modern real estate showcase website featuring curated property banners, structured service and advisor contact cards, custom brand identity, and smooth motion interactions.',
    highlights: ['Real Estate UI', 'Framer Motion', 'Swiper Gallery', 'Lead Capture'],
  },
  {
    id: 'samruddhi-collection',
    name: 'Samruddhi Collection Boutique',
    client: 'Samruddhi Collection (Sangamner)',
    domain: 'samruddhicollection.com',
    url: 'https://samruddhicollection.com/',
    category: 'Business Websites',
    icon: Storefront,
    iconStyle: 'text-pink-600 bg-pink-50 border-pink-200/70',
    description:
      'Responsive ethnic wear and boutique fashion website crafted with a dedicated Collections showcase, sticky navigation, validated customer enquiry form, and structured SEO sitemap.',
    highlights: ['Collections Showcase', 'Tailwind CSS v4', 'SEO Sitemap', 'Docker Hosting'],
  },
  {
    id: 'teerth-yatra',
    name: 'Teerth Yatra Portal',
    client: 'Teerth Yatra Pilgrimage Tours',
    domain: 'teerthyatra.in',
    url: 'https://teerthyatra.in/',
    category: 'Business Websites',
    icon: Globe,
    iconStyle: 'text-amber-600 bg-amber-50 border-amber-200/70',
    description:
      'Dedicated spiritual and pilgrimage tour showcase built with React, TypeScript, and Radix UI components, highlighting curated yatra itineraries and seamless traveller enquiries.',
    highlights: ['React + TypeScript', 'Radix UI', 'Yatra Packages', 'Responsive UI'],
  },
  {
    id: 'procotify-india',
    name: 'Procotify India LLP (3PowderCoat)',
    client: 'Procotify India LLP',
    domain: 'procoatifyindia.com',
    url: 'https://procoatifyindia.com/',
    category: 'Business Websites',
    icon: Factory,
    iconStyle: 'text-cyan-700 bg-cyan-50 border-cyan-200/70',
    description:
      'Industrial powder coating corporate website refined for live production with streamlined navigation, product catalogue sliders, consent compliance updates, and EmailJS enquiry integration.',
    highlights: ['Corporate Website', 'Product Catalogue', 'EmailJS', 'Production Build'],
  },
];

const CATEGORIES = [
  'All Projects',
  'Web Apps & CRMs',
  'SaaS & Portals',
  'E-Commerce',
  'Business Websites',
];

export default function Projects() {
  const [activeCategory, setActiveCategory] = useState('All Projects');

  const categoryCounts = useMemo(() => {
    const counts = { 'All Projects': PROJECTS.length };
    for (const p of PROJECTS) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, []);

  const visibleProjects = useMemo(() => {
    if (activeCategory === 'All Projects') return PROJECTS;
    return PROJECTS.filter((p) => p.category === activeCategory);
  }, [activeCategory]);

  const handleOpenDemoModal = () => {
    window.dispatchEvent(new CustomEvent('open-enquiry-modal'));
  };

  return (
    <div className="pt-24 bg-brand-cream-light min-h-screen pb-16 sm:pb-20">
      <SEOHead
        title="Our Projects & Live Portfolio"
        description="Explore live web applications, enterprise CRMs, e-commerce platforms, SaaS portals, and business websites designed and deployed by Advait Digital."
        keywords="Advait Digital portfolio, web development projects Pune, CRM development India, e-commerce websites Pune, SaaS development, Advait Digital clients"
        canonical="/projects"
        schema={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Our Projects — Advait Digital',
          url: 'https://advaitdigital.co.in/projects',
        }}
      />

      {/* Hero Banner */}
      <section className="bg-brand-charcoal text-white py-12 sm:py-16 md:py-20 relative overflow-hidden">
        <div className="absolute -top-24 right-0 w-[460px] h-[460px] bg-brand-orange/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-0 w-[340px] h-[340px] bg-white/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/10 text-brand-orange text-xs font-bold uppercase tracking-wider">
            <Sparkle size={14} weight="fill" />
            <span>Our Live Portfolio</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif leading-tight max-w-3xl mx-auto">
            Digital Products, CRMs &amp; Websites Built for Real Businesses
          </h1>

          <p className="text-[#E5E4DE]/75 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-medium">
            From high-converting corporate websites and online stores to custom enterprise CRMs, billing portals, and SaaS suites — explore the live platforms engineered by our team.
          </p>

          {/* Compact Trust Metrics */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-xs font-semibold text-[#E5E4DE]/85">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              {PROJECTS.length} Live Deployments Featured
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <SquaresFour size={15} className="text-brand-orange" weight="fill" />
              Web Apps, E-Commerce &amp; CRMs
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10">
              <Globe size={15} className="text-brand-orange" weight="fill" />
              Production Hosted &amp; Active
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 space-y-8 sm:space-y-10">
        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
          {CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer border flex items-center gap-2 ${
                  isActive
                    ? 'bg-brand-charcoal text-white border-brand-charcoal shadow-md'
                    : 'bg-white text-brand-charcoal border-brand-charcoal/10 hover:border-brand-orange hover:text-brand-orange'
                }`}
              >
                <span>{category}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-brand-orange text-white'
                      : 'bg-brand-cream text-brand-charcoal-light'
                  }`}
                >
                  {categoryCounts[category] || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleProjects.map((project, index) => {
            const ProjectIcon = project.icon;
            const orderLabel = String(PROJECTS.indexOf(project) + 1).padStart(2, '0');
            return (
              <motion.article
                key={project.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.24) }}
                className="rounded-2xl bg-white border border-brand-charcoal/5 p-6 shadow-[0_12px_32px_-16px_rgba(44,41,39,0.14)] hover:border-brand-orange/70 hover:shadow-[0_20px_44px_-16px_rgba(243,99,8,0.16)] transition-all duration-300 flex flex-col justify-between group"
              >
                <div className="space-y-4">
                  {/* Top Meta Row */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-cream-light border border-brand-charcoal/10 text-[11px] font-bold text-brand-charcoal">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {project.category}
                    </span>
                    <span className="text-xs font-extrabold tracking-wider text-brand-charcoal-light/40 tabular-nums">
                      #{orderLabel}
                    </span>
                  </div>

                  {/* Icon & Title */}
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${project.iconStyle}`}
                    >
                      <ProjectIcon size={22} weight="duotone" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold font-serif text-brand-charcoal leading-snug group-hover:text-brand-orange transition-colors">
                        {project.name}
                      </h2>
                      <p className="text-xs font-semibold text-brand-charcoal-light/70 truncate mt-0.5">
                        {project.client}
                      </p>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs sm:text-[13px] text-brand-charcoal-light leading-relaxed font-medium">
                    {project.description}
                  </p>

                  {/* Capability / Stack Pills */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {project.highlights.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-lg bg-neutral-50 border border-neutral-200/90 text-[11px] font-semibold text-brand-charcoal-light"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card Footer Link */}
                <div className="pt-4 mt-5 border-t border-brand-charcoal/10 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold text-neutral-500 truncate">
                    {project.domain}
                  </span>
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-charcoal text-white hover:bg-brand-orange text-xs font-bold transition-colors duration-200 shrink-0 shadow-xs"
                  >
                    <span>Visit Live</span>
                    <ArrowUpRight size={14} weight="bold" />
                  </a>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom CTA Banner */}
        <div className="rounded-2xl bg-brand-charcoal text-white p-8 sm:p-10 md:p-12 border border-brand-charcoal/5 relative overflow-hidden">
          <div className="absolute -right-20 -bottom-20 w-72 h-72 bg-brand-orange/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-orange">
                Ready to Build Yours?
              </span>
              <h3 className="text-2xl sm:text-3xl font-bold font-serif leading-tight">
                Need a Custom Website, E-Commerce Store, or CRM Like These?
              </h3>
              <p className="text-xs sm:text-sm text-[#E5E4DE]/75 font-medium leading-relaxed">
                From design and full-stack development to WhatsApp API, SMS, and hosting automation — let&apos;s launch your next digital product.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleOpenDemoModal}
                className="px-5 py-3 rounded-xl bg-brand-orange hover:bg-white hover:text-brand-charcoal text-white text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer inline-flex items-center gap-2 shadow-md"
              >
                <span>Start Your Project</span>
                <ArrowRight size={16} weight="bold" />
              </button>
              <Link
                to="/services/web-dev"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs sm:text-sm font-bold transition-colors duration-200"
              >
                Explore Web Dev
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

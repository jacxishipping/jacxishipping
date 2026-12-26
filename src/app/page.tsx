import type { Metadata } from 'next';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import CinematicHero from '@/components/hero/CinematicHero';
import StatStrip from '@/components/landing/StatStrip';
import RouteFinderSection from '@/components/landing/RouteFinderSection';
import LiveLaneSection from '@/components/landing/LiveLaneSection';
import PartnerMarquee from '@/components/landing/PartnerMarquee';
import CtaBand from '@/components/landing/CtaBand';
import Reveal from '@/components/landing/Reveal';
import StickyCtaBar from '@/components/landing/StickyCtaBar';
import SectionBridge from '@/components/landing/SectionBridge';
import AboutMiniSection from '@/components/sections/AboutMiniSection';
import QuoteFormSection from '@/components/sections/QuoteFormSection';
import ContactSection from '@/components/sections/home/ContactSection';
import FAQSection from '@/components/sections/home/FAQSection';
import ProcessSection from '@/components/sections/home/ProcessSection';
import PublicRateCalculatorSection from '@/components/sections/PublicRateCalculatorSection';
import RoutesAnimatedSection from '@/components/sections/RoutesAnimatedSection';
import ServicesPreviewSection from '@/components/sections/home/ServicesPreviewSection';
import { buildLandingStructuredData } from '@/lib/landing-structured-data';

export const metadata: Metadata = {
  openGraph: {
    title: 'JACXI Shipping — Vehicle Shipping to Afghanistan',
    description:
      'Vehicle shipping from the USA and Canada to Afghanistan via Mersin or the UAE, with customs clearance and delivery to all 34 provinces.',
    type: 'website',
    images: ['/images/jacxi-vessel-preview.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JACXI Shipping — Vehicle Shipping to Afghanistan',
    description:
      'Vehicle shipping from the USA and Canada to Afghanistan via Mersin or the UAE, with customs clearance and delivery to all 34 provinces.',
    images: ['/images/jacxi-vessel-preview.png'],
  },
};

const structuredData = buildLandingStructuredData();

export default function Home() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] font-sans selection:bg-[#D4AF37] selection:text-[#15243B]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <Header />
      <main id="main-content">
        <CinematicHero />
        <div id="hero-after">
          <SectionBridge label="The journey continues" labelKey="landing.bridgeJourney" />
        </div>
        <StatStrip />
        <LiveLaneSection />
        <RouteFinderSection />
        <Reveal variant="fade">
          <RoutesAnimatedSection />
        </Reveal>
        <Reveal variant="fade">
          <PartnerMarquee />
        </Reveal>
        <Reveal variant="fade">
          <ServicesPreviewSection />
        </Reveal>
        <Reveal variant="fade">
          <ProcessSection />
        </Reveal>
        <Reveal variant="fade">
          <PublicRateCalculatorSection />
        </Reveal>
        <Reveal variant="fade">
          <AboutMiniSection />
        </Reveal>
        <Reveal variant="fade">
          <FAQSection />
        </Reveal>
        <Reveal variant="fade">
          <QuoteFormSection />
        </Reveal>
        <Reveal variant="fade">
          <ContactSection />
        </Reveal>
        <Reveal variant="fade">
          <CtaBand />
        </Reveal>
      </main>
      <StickyCtaBar />
      <Footer />
    </div>
  );
}

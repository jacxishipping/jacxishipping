import type { Metadata } from 'next';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import CinematicHero from '@/components/hero/CinematicHero';
import StatStrip from '@/components/landing/StatStrip';
import ConversionBridge from '@/components/landing/ConversionBridge';
import RouteFinderSection from '@/components/landing/RouteFinderSection';
import LiveLaneSection from '@/components/landing/LiveLaneSection';
import ShowcaseTabs from '@/components/landing/ShowcaseTabs';
import PartnerMarquee from '@/components/landing/PartnerMarquee';
import CtaBand from '@/components/landing/CtaBand';
import Reveal from '@/components/landing/Reveal';
import CorridorCompare from '@/components/landing/CorridorCompare';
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
import TestimonialsSection from '@/components/sections/home/TestimonialsSection';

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

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'JACXI Shipping',
      url: 'https://www.jacxishipping.com',
      logo: 'https://www.jacxishipping.com/main-logo.png',
      email: 'info@jacxi.com',
      telephone: ['+1-925-200-8927', '+93-704-117-413'],
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Herat Customs Department',
        addressLocality: 'Herat',
        addressCountry: 'AF',
      },
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Which route does JACXI use for Afghanistan vehicle shipping?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'JACXI coordinates vehicle shipping from across the USA and Canada to Afghanistan using one of two route options: through Mersin, Turkey or through UAE, followed by customs clearance and delivery inside Afghanistan.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can you deliver outside Herat or Kabul?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Herat is a primary hub, and JACXI supports delivery planning across all 34 Afghan provinces including Kabul, Kandahar, Mazar-i-Sharif, Jalalabad, and Kunduz.',
          },
        },
      ],
    },
  ],
};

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
        <SectionBridge label="The journey continues" />
        <StatStrip />
        <ConversionBridge />
        <LiveLaneSection />
        <RouteFinderSection />
        <Reveal variant="fade">
          <CorridorCompare />
        </Reveal>
        <ShowcaseTabs />
        <PartnerMarquee />
        <Reveal variant="fade">
          <RoutesAnimatedSection />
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
          <TestimonialsSection />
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
        <SectionBridge label="Ready when you are" />
        <Reveal variant="fade">
          <CtaBand />
        </Reveal>
      </main>
      <StickyCtaBar />
      <Footer />
    </div>
  );
}

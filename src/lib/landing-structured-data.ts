export function buildLandingStructuredData() {
  return {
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
        '@type': 'Service',
        name: 'International vehicle shipping to Afghanistan',
        provider: { '@type': 'Organization', name: 'JACXI Shipping' },
        areaServed: { '@type': 'Country', name: 'Afghanistan' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://www.jacxishipping.com',
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Which route does JACXI use for Afghanistan vehicle shipping?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'JACXI coordinates vehicle shipping from across the USA and Canada to Afghanistan using Mersin, Turkey or UAE corridor options, followed by customs coordination and delivery inside Afghanistan.',
            },
          },
          {
            '@type': 'Question',
            name: 'Can you deliver outside Herat or Kabul?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. JACXI coordinates delivery planning across Afghan provinces, subject to route availability and final dispatch verification.',
            },
          },
        ],
      },
    ],
  };
}

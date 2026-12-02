export const shop = {
  name: 'Custo Print',
  origin: 'https://custoprintshop.com',
  email: 'info@custoprintshop.com',
  phone: '585-434-5015',
  phoneE164: '+15854345015',
  street: '1600 W Ridge Rd, Suite 5',
  city: 'Rochester',
  region: 'NY',
  zip: '14615',
  hours: {
    days: 'Monday–Friday',
    daysShort: 'Mon–Fri',
    daysSpoken: 'Monday through Friday',
    time: '11 AM–6 PM',
    timeSpoken: '11 AM to 6 PM',
    opens: '11:00',
    closes: '18:00',
    weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  },
  instagram: 'https://www.instagram.com/custoprints/',
  services: [
    'Custom apparel',
    'Embroidery',
    'Banners or signs',
    'Labels or stickers',
    'Cards or flyers',
    'Small Business Starter Kit',
    'Event Pack',
    'Something else',
  ],
};

export const apparel = [
  {
    name: 'T-shirts',
    tiers: [
      { min: 1, max: 4, oneSide: 28, twoSides: 35 },
      { min: 5, max: 9, oneSide: 25, twoSides: 30 },
      { min: 10, max: 25, oneSide: 18, twoSides: 22, featured: true },
    ],
  },
  {
    name: 'Hoodies',
    tiers: [
      { min: 1, max: 4, oneSide: 35, twoSides: 45 },
      { min: 5, max: 9, oneSide: 30, twoSides: 40 },
      { min: 10, max: 25, oneSide: 26, twoSides: 35 },
    ],
  },
  {
    name: 'Long sleeves',
    tiers: [
      { min: 1, max: 4, oneSide: 32, twoSides: 40 },
      { min: 5, max: 9, oneSide: 28, twoSides: 35 },
      { min: 10, max: 25, oneSide: 24, twoSides: 30 },
    ],
  },
];

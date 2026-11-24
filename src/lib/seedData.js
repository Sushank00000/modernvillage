// Starter data so the site is usable on first load. Edit these records (or the
// localStorage "gramseva_panchayats" key) to match the real offices and contacts.
// Coordinates and emails are placeholders for demonstration; verify before real use.

export const SEED_PANCHAYATS = [
  { name: 'Udupi Gram Panchayat', official_email: 'udupi.gp@example.gov.in', latitude: 13.3409, longitude: 74.7421, radius_meters: 5000, area_description: 'Udupi town and surrounding hamlets' },
  { name: 'Manipal Gram Panchayat', official_email: 'manipal.gp@example.gov.in', latitude: 13.3525, longitude: 74.7860, radius_meters: 4000, area_description: 'Manipal and nearby villages' },
  { name: 'Brahmavar Gram Panchayat', official_email: 'brahmavar.gp@example.gov.in', latitude: 13.4167, longitude: 74.7500, radius_meters: 6000, area_description: 'Brahmavar and coastal hamlets' },
  { name: 'Kundapura Gram Panchayat', official_email: 'kundapura.gp@example.gov.in', latitude: 13.6160, longitude: 74.6925, radius_meters: 6000, area_description: 'Kundapura and northern villages' },
];

export const SEED_SCHEMES = [
  { name: 'PM Awas Yojana (Gramin)', description: 'Housing for rural poor', category: 'housing', eligibility: 'BPL families in rural areas', benefits: 'Financial assistance to build house', apply_url: 'https://pmayg.nic.in' },
  { name: 'Pradhan Mantri Fasal Bima Yojana', description: 'Crop insurance for farmers', category: 'agriculture', eligibility: 'All farmers growing notified crops', benefits: 'Insurance cover for crop loss', apply_url: 'https://pmfby.gov.in' },
  { name: 'Ayushman Bharat Yojana', description: 'Health insurance up to ₹5 lakh per year', category: 'health', eligibility: 'Economically weaker sections', benefits: 'Free treatment at empanelled hospitals', apply_url: 'https://pmjay.gov.in' },
  { name: 'PM Kisan Samman Nidhi', description: '₹6000/year direct transfer to farmers', category: 'agriculture', eligibility: 'Small and marginal farmers', benefits: '₹6000 annually in 3 instalments', apply_url: 'https://pmkisan.gov.in' },
  { name: 'Mahila Shakti Kendra', description: 'Empowerment of rural women', category: 'women', eligibility: 'Rural women', benefits: 'Skill development and awareness programs', apply_url: 'https://wcd.nic.in' },
];

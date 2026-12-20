// Profile content. Edit this file, then run `node profile/build.mjs`.
export const profile = {
  login: 'RidzZP',
  name: 'Ridwan Zulfahmi',
  role: 'Full Stack Developer',
  location: 'East Jakarta, Indonesia',
  website: 'https://ridwanzulfahmi.tech',
  websiteLabel: 'ridwanzulfahmi.tech',
  email: 'ridzprog@gmail.com',
  linkedin: 'https://www.linkedin.com/in/ridwan-zulfahmi/',
  instagram: 'https://instagram.com/ridzfhmi/',
  github: 'https://github.com/RidzZP',
  years: '4+',
  taglines: [
    'Architecting scalable web & mobile systems',
    'Turning manual processes into digital products',
    'Microservices · Kafka · Kubernetes · Cloud',
    'Shipping AI-driven solutions & automation',
  ],
  domains: ['Aviation', 'Legal Tech', 'GovTech', 'Travel', 'Automotive', 'F&B', 'Logistics'],
  now: {
    company: 'MY INDO AIRLINES',
    role: 'Full Stack Developer',
  },
};

export const experience = [
  {
    role: 'Full Stack Developer',
    company: 'MY INDO AIRLINES',
    place: 'Jakarta',
    period: 'Jul 2026 — Present',
    current: true,
    points: [
      'Warehouse system for 200K+ aircraft parts with full movement history',
      'Flight movement tracking over 2M+ records, 1K+ new movements daily',
    ],
    stack: ['Azure', 'ASP.NET', 'C#', 'Golang', 'SQL Server'],
  },
  {
    role: 'Full Stack Developer',
    company: 'Shoppias LLC',
    place: 'Remote · Argentina',
    period: 'Jul 2025 — Dec 2025',
    points: [
      'APIs & databases for a large-scale US legal platform (Law Firm Campos)',
      'Led AI legal chatbot & consultant assistant, Zoho / Clio integrations',
    ],
    stack: ['Node.js', 'AI', 'Zoho CRM', 'Clio', 'Payments'],
  },
  {
    role: 'Full Stack Developer',
    company: 'PT Erlangga Group',
    place: 'Jakarta',
    period: 'Aug 2023 — Jul 2026',
    points: [
      'Led 6+ web & mobile apps: e-commerce, travel, F&B, automotive',
      'Microservices with Kafka & RabbitMQ, GCP infra, CI/CD on GitLab',
    ],
    stack: ['React', 'React Native', 'Kafka', 'GCP', 'Docker'],
  },
  {
    role: 'Software Engineer',
    company: 'CFCD',
    place: 'Bekasi',
    period: 'Jan 2023 — May 2023',
    points: [
      'Internal dashboards for CSR program tracking & reporting',
      'REST APIs for web & mobile with real-time data sync',
    ],
    stack: ['REST API', 'WordPress', 'MySQL'],
  },
];

export const projects = [
  {
    slug: 'aircraft-wms',
    title: 'Aircraft Parts WMS',
    org: 'MY INDO AIRLINES',
    tag: 'Aviation',
    metric: '200K+',
    metricLabel: 'part records',
    desc: 'Warehouse management for aircraft parts with complete movement history.',
    stack: ['ASP.NET', 'C#', 'SQL Server', 'Azure'],
  },
  {
    slug: 'flight-tracking',
    title: 'Flight Movement Tracking',
    org: 'MY INDO AIRLINES',
    tag: 'Aviation',
    metric: '2M+',
    metricLabel: 'movements tracked',
    desc: 'Real-time visibility into aircraft operations, 1K+ new movements a day.',
    stack: ['.NET', 'Golang', 'SQL Server', 'Azure'],
  },
  {
    slug: 'law-firm-campos',
    title: 'Law Firm Campos',
    org: 'Shoppias LLC',
    tag: 'Legal Tech · AI',
    metric: 'AI',
    metricLabel: 'chatbot + assistant',
    desc: 'Large-scale US legal platform with Zoho, Clio, payments and AI tooling.',
    stack: ['Node.js', 'AI', 'Zoho', 'Clio'],
  },
  {
    slug: 'siplah',
    title: 'SIPLah EurekaBookhouse',
    org: 'PT Erlangga Group',
    tag: 'GovTech E-Commerce',
    metric: 'Nationwide',
    metricLabel: 'gov procurement',
    desc: 'Government procurement e-commerce used by schools across Indonesia.',
    stack: ['REST API', 'MySQL', 'GCP', 'Dashboard'],
  },
  {
    slug: 'master-diskon',
    title: 'Master Diskon',
    org: 'PT Erlangga Group',
    tag: 'Travel Booking',
    metric: '3 APIs',
    metricLabel: 'hotel · flight · train',
    desc: 'Microservices for high-volume booking with real-time pricing.',
    stack: ['Microservices', 'Kafka', 'Redis', 'Docker'],
  },
  {
    slug: 'logistics-pipeline',
    title: 'Logistics Data Pipeline',
    org: 'PT Erlangga Group',
    tag: 'Logistics',
    metric: 'Kafka',
    metricLabel: 'fault-tolerant',
    desc: 'High-throughput service moving logistics data across distributed systems.',
    stack: ['Kafka', 'Node.js', 'Docker', 'Kubernetes'],
  },
];

export const moreProjects = [
  ['IATA CASS & Data Mining', 'Python tools for cargo settlement'],
  ['Crew Transport Scheduler', 'Driver pickups for flight crews'],
  ['AI Complaint Chatbot', 'Automated ticketing with NLU'],
  ['Katarasa', 'F&B ordering & payments'],
  ['Jaja Auto', 'Vehicle listings & financing'],
  ['Complaint Reporting App', 'React Native mobile app'],
];

export const stack = [
  ['Frontend', ['React', 'Next.js', 'Redux', 'Zustand', 'React Native', 'Expo', 'Tailwind CSS', 'Bootstrap']],
  ['Backend', ['Node.js', 'Express', 'NestJS', 'Laravel', 'CodeIgniter', 'Spring', '.NET', 'Golang', 'Python']],
  ['Data & Messaging', ['MySQL', 'PostgreSQL', 'MongoDB', 'SQL Server', 'Redis', 'Elasticsearch', 'Kafka', 'RabbitMQ', 'LavinMQ']],
  ['Cloud & DevOps', ['Azure', 'GCP', 'Cloudflare', 'Docker', 'Kubernetes', 'GitLab CI', 'Azure DevOps', 'Linux']],
  ['AI & Automation', ['AI Chatbots', 'AI Assistants', 'Vertex AI', 'BigQuery', 'Data Mining', 'Workflow Automation']],
];

export const education = [
  {
    school: 'Universitas Pamulang',
    degree: 'B.Sc. Computer Science',
    detail: 'GPA 3.78 / 4.00',
    period: '2025 — 2029 (expected)',
  },
  {
    school: 'SMKN 2 Kuningan',
    degree: 'Software Engineering',
    detail: 'Vocational program',
    period: '2020 — 2023',
  },
];

export const certifications = [
  ['Generative AI Essentials on AWS', 'AWS', 'Sep 2025'],
  ['AWS Cloud Architecture: Migration & Networking', 'AWS', 'Aug 2025'],
  ['AWS Cloud Foundations', 'AWS', 'Aug 2025'],
  ['CI/CD Training', 'ID-Networkers', 'Aug 2024'],
  ['2nd Place · IT Web Competition', 'Universitas Kuningan', 'Dec 2022'],
];

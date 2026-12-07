/* ============================================================
   LUMICHROME — Brand Color Archive Dataset (Lazy-Loaded)
   Documented brand palettes with transparent provenance, colour
   roles, RGB values, historical transitions, and cached OKLab
   multi-facet similarity comparisons.
   ============================================================ */

import { hexToRgb, normalizeHex, oklabDistance, rgbToHsl, rgbToOklab } from '../color.js';
import { deltaELabel } from './similarity-engine.js';

export const BRAND_SOURCE_TYPES = {
  official: {
    id: 'official',
    label: 'Official brand guidelines',
    shortLabel: 'Official Guidelines',
    description: 'Published directly on an official brand portal, press kit, or developer design system.'
  },
  secondary: {
    id: 'secondary',
    label: 'Published secondary reference',
    shortLabel: 'Secondary Reference',
    description: 'Cross-referenced from reputable colour archives such as Lockedown SEO Social Media Colors or documented brand directories.'
  },
  sampled: {
    id: 'sampled',
    label: 'Logo / website sampled',
    shortLabel: 'Sampled',
    description: 'Observed from official logo assets or product surfaces where formal hex tables are omitted.'
  },
  approximate: {
    id: 'approximate',
    label: 'Approximate / unverified',
    shortLabel: 'Approximate',
    description: 'Community-documented approximation not backed by a static official hex specification.'
  }
};

export const BRAND_ARCHIVE_CATEGORIES = [
  'Social Media',
  'Communication',
  'Technology',
  'Software & Developer',
  'Entertainment',
  'Design Tools',
  'E-commerce',
  'Finance & Payments',
  'Gaming'
];

const LAST_AUDIT_DATE = '2026-12-07';
const LOCKEDOWN_URL = 'https://lockedownseo.com/social-media-colors/';

const RAW_BRAND_RECORDS = [
  // --- SOCIAL MEDIA ---
  {
    id: 'facebook',
    brand: 'Facebook',
    category: 'Social Media',
    primaryColor: '#0866FF',
    colors: [
      { hex: '#0866FF', name: 'Facebook Blue', role: 'Primary' },
      { hex: '#1C1E21', name: 'Charcoal Ink', role: 'Surface / Text' },
      { hex: '#FFFFFF', name: 'Pure White', role: 'Contrast / Ground' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors (Meta Brand ref)',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Updated Facebook electric blue (#0866FF) audited on Lockedown SEO (Aug 2026); Meta Brand Resource Center publishes core identity guidance.',
    historical: [
      { era: '2019–2023 Identity', colors: [{ hex: '#1877F2', name: 'Classic Facebook Blue', role: 'Historical Primary' }] },
      { era: 'Pre-2019 Heritage', colors: [{ hex: '#3B5998', name: 'Heritage Navy Blue', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'instagram',
    brand: 'Instagram',
    category: 'Social Media',
    primaryColor: '#C32AA3',
    colors: [
      { hex: '#C32AA3', name: 'Instagram Magenta', role: 'Primary Gradient Anchor' },
      { hex: '#4C5FD7', name: 'Indigo Blue', role: 'Gradient Stop' },
      { hex: '#7232BD', name: 'Royal Violet', role: 'Gradient Stop' },
      { hex: '#F46F30', name: 'Tangerine Flame', role: 'Gradient Stop' },
      { hex: '#FFDC7D', name: 'Warm Gold', role: 'Gradient Highlight' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO · Meta Instagram Brand Assets',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Instagram uses a multi-stop gradient logomark rather than a single flat colour; Meta also documents luminous campaign stops (#FF0069, #7638FA, #FFD600).'
  },
  {
    id: 'x-twitter',
    brand: 'X (formerly Twitter)',
    category: 'Social Media',
    primaryColor: '#000000',
    colors: [
      { hex: '#000000', name: 'X Black', role: 'Primary' },
      { hex: '#FFFFFF', name: 'Contrast White', role: 'Contrast' },
      { hex: '#14171A', name: 'Obsidian Ink', role: 'UI Neutral' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Reflects the 2023 X monochrome rebrand (#000000) distinct from the earlier Twitter Blue interface system.',
    historical: [
      {
        era: '2012–2023 Twitter Identity',
        colors: [
          { hex: '#1DA1F2', name: 'Twitter Blue', role: 'Historical Primary' },
          { hex: '#1D9BF0', name: 'Chirp UI Blue', role: 'Historical UI Accent' },
          { hex: '#AAB8C2', name: 'Dark Gray', role: 'Historical Secondary' },
          { hex: '#E1E8ED', name: 'Light Gray', role: 'Historical Border' },
          { hex: '#F5F8FA', name: 'Extra Light Gray', role: 'Historical Surface' }
        ]
      }
    ]
  },
  {
    id: 'tiktok',
    brand: 'TikTok',
    category: 'Social Media',
    primaryColor: '#010101',
    colors: [
      { hex: '#010101', name: 'TikTok Ink Black', role: 'Primary' },
      { hex: '#69C9D0', name: 'Electric Aqua', role: 'Accent' },
      { hex: '#EE1D52', name: 'Razzmatazz Crimson', role: 'Accent' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Mark offsets cyan (#69C9D0) and crimson (#EE1D52) around dense near-black (#010101); UI variants also appear as #25F4EE and #FE2C55.'
  },
  {
    id: 'linkedin',
    brand: 'LinkedIn',
    category: 'Social Media',
    primaryColor: '#0A66C2',
    colors: [
      { hex: '#0A66C2', name: 'LinkedIn Blue', role: 'Primary' },
      { hex: '#000000', name: 'Black', role: 'Neutral Ink' },
      { hex: '#FFFFFF', name: 'White', role: 'Surface' },
      { hex: '#F0B6A8', name: 'Warm Clay Accent', role: 'Secondary Accent' }
    ],
    sourceUrl: 'https://brand.linkedin.com/',
    sourceLabel: 'LinkedIn Brand Guidelines',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Modern accessible LinkedIn Blue (#0A66C2), distinguishing official logo usage from dark slate editorial surfaces.',
    historical: [
      { era: 'Pre-2019 Legacy Blue', colors: [{ hex: '#0077B5', name: 'Legacy LinkedIn Blue', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'pinterest',
    brand: 'Pinterest',
    category: 'Social Media',
    primaryColor: '#E60023',
    colors: [
      { hex: '#E60023', name: 'Pinterest Red', role: 'Primary' },
      { hex: '#BD081C', name: 'Deep Carmine', role: 'Secondary / Hover' },
      { hex: '#FFEBE7', name: 'Blush Tint', role: 'Accent Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO · Secondary Brand Guidelines',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Documents both current bright Pinterest Red (#E60023) and classic deep badge red (#BD081C).'
  },
  {
    id: 'snapchat',
    brand: 'Snapchat',
    category: 'Social Media',
    primaryColor: '#FFFC00',
    colors: [
      { hex: '#FFFC00', name: 'Snapchat Yellow', role: 'Primary' },
      { hex: '#000000', name: 'Black', role: 'Stroke / Ink' },
      { hex: '#FFFFFF', name: 'Ghost White', role: 'Icon Fill' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'High-luminance yellow mark anchored strictly with black stroke and white ghost outline.'
  },
  {
    id: 'reddit',
    brand: 'Reddit',
    category: 'Social Media',
    primaryColor: '#FF4500',
    colors: [
      { hex: '#FF4500', name: 'OrangeRed', role: 'Primary' },
      { hex: '#FF5700', name: 'Secondary Orange', role: 'Secondary' },
      { hex: '#5F99CF', name: 'Periwinkle Blue', role: 'Accent' },
      { hex: '#336699', name: 'Deep Link Blue', role: 'Link UI' },
      { hex: '#CEE3F8', name: 'Soft Sky Tint', role: 'Surface Accent' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Signature OrangeRed (#FF4500) paired with cool periwinkle blues from Reddit visual identity.'
  },
  {
    id: 'bluesky',
    brand: 'Bluesky',
    category: 'Social Media',
    primaryColor: '#0A7AFF',
    colors: [
      { hex: '#0A7AFF', name: 'Bluesky Azure', role: 'Primary' },
      { hex: '#FFFFFF', name: 'Sky White', role: 'Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Primary sky-blue butterfly brand mark documented by Lockedown SEO.'
  },
  {
    id: 'mastodon',
    brand: 'Mastodon',
    category: 'Social Media',
    primaryColor: '#6364FF',
    colors: [
      { hex: '#6364FF', name: 'Mastodon Blurple', role: 'Primary' },
      { hex: '#563ACC', name: 'Deep Indigo', role: 'Secondary' },
      { hex: '#17063B', name: 'Night Plum', role: 'Dark Background' },
      { hex: '#2F0C7A', name: 'Royal Purple', role: 'Accent' },
      { hex: '#858AFA', name: 'Soft Lavender', role: 'Highlight' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Violet-indigo palette separating logo mark blurple from federated web client dark theme tokens.'
  },
  {
    id: 'tumblr',
    brand: 'Tumblr',
    category: 'Social Media',
    primaryColor: '#35465D',
    colors: [
      { hex: '#35465D', name: 'Tumblr Slate Navy', role: 'Primary' },
      { hex: '#001935', name: 'Deep Midnight', role: 'App Background' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Muted steel-navy mark (#35465D) alongside midnight app surface (#001935).'
  },
  {
    id: 'flickr',
    brand: 'Flickr',
    category: 'Social Media',
    primaryColor: '#006ADD',
    colors: [
      { hex: '#006ADD', name: 'Flickr Blue', role: 'Primary' },
      { hex: '#F40083', name: 'Flickr Pink', role: 'Secondary' },
      { hex: '#177FFF', name: 'Bright Azure', role: 'Accent' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Twin-dot magenta (#F40083) and blue (#006ADD) identity.'
  },

  // --- COMMUNICATION ---
  {
    id: 'discord',
    brand: 'Discord',
    category: 'Communication',
    primaryColor: '#5865F2',
    colors: [
      { hex: '#5865F2', name: 'Blurple', role: 'Primary' },
      { hex: '#E0E3FF', name: 'Light Blurple', role: 'Secondary' },
      { hex: '#57F287', name: 'Spring Green', role: 'Accent' },
      { hex: '#FEE75C', name: 'Sun Yellow', role: 'Accent' },
      { hex: '#EB459E', name: 'Fuchsia', role: 'Accent' },
      { hex: '#ED4245', name: 'Signal Red', role: 'Accent' },
      { hex: '#23272A', name: 'Not Quite Black', role: 'Dark Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://discord.com/branding',
    sourceLabel: 'Discord Brand Guidelines',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Official 2021+ Blurple (#5865F2) specification and expressive brand palette, distinct from in-app client theme grays (#2B2D31).',
    historical: [
      { era: '2015–2021 Legacy Blurple', colors: [{ hex: '#7289DA', name: 'Classic Blurple', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'whatsapp',
    brand: 'WhatsApp',
    category: 'Communication',
    primaryColor: '#25D366',
    colors: [
      { hex: '#25D366', name: 'WhatsApp Green', role: 'Primary' },
      { hex: '#075E54', name: 'Teal Green Dark', role: 'Secondary' },
      { hex: '#128C7E', name: 'Teal Green', role: 'Secondary' },
      { hex: '#DCF8C6', name: 'Outgoing Bubble', role: 'UI Surface Tint' },
      { hex: '#34B7F1', name: 'Checkmark Blue', role: 'Accent' }
    ],
    sourceUrl: 'https://about.meta.com/brand/resources/whatsapp/whatsapp-brand-assets/',
    sourceLabel: 'Meta Brand Resource Center · WhatsApp',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Signal green (#25D366) mark with dark teal structural accents documented under Meta Brand Assets and cross-checked with Lockedown SEO.'
  },
  {
    id: 'slack',
    brand: 'Slack',
    category: 'Communication',
    primaryColor: '#4A154B',
    colors: [
      { hex: '#4A154B', name: 'Aubergine', role: 'Primary' },
      { hex: '#36C5F0', name: 'Horchata Blue', role: 'Secondary' },
      { hex: '#2EB67D', name: 'Slack Green', role: 'Accent' },
      { hex: '#ECB22E', name: 'Slack Yellow', role: 'Accent' },
      { hex: '#E01E5A', name: 'Slack Red', role: 'Accent' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://slack.com/marketing/brand-guidelines',
    sourceLabel: 'Slack Brand Guidelines',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Official Slack core Aubergine (#4A154B) and 4-petal hashtag mark hues.'
  },
  {
    id: 'telegram',
    brand: 'Telegram',
    category: 'Communication',
    primaryColor: '#24A1DE',
    colors: [
      { hex: '#24A1DE', name: 'Telegram Sky Blue', role: 'Primary' },
      { hex: '#0088CC', name: 'Telegram Web Blue', role: 'Secondary / Action' },
      { hex: '#FFFFFF', name: 'White', role: 'Plane Mark Fill' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO · Secondary Brand ref',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'App icon gradient centers on #24A1DE; official embed buttons commonly use #0088CC.'
  },
  {
    id: 'skype',
    brand: 'Skype',
    category: 'Communication',
    primaryColor: '#00AFF0',
    colors: [
      { hex: '#00AFF0', name: 'Skype Cyan', role: 'Primary' },
      { hex: '#0078D7', name: 'Microsoft Fluent Blue', role: 'Secondary' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Bright sky cyan mark with deep Microsoft accent blue.'
  },

  // --- TECHNOLOGY ---
  {
    id: 'google',
    brand: 'Google',
    category: 'Technology',
    primaryColor: '#4285F4',
    colors: [
      { hex: '#4285F4', name: 'Google Blue 500', role: 'Primary' },
      { hex: '#EA4335', name: 'Google Red 500', role: 'Primary Quartet' },
      { hex: '#FBBC04', name: 'Google Yellow 500', role: 'Primary Quartet' },
      { hex: '#34A853', name: 'Google Green 500', role: 'Primary Quartet' },
      { hex: '#3C4043', name: 'Google Grey 700', role: 'Neutral Ink' }
    ],
    sourceUrl: 'https://about.google/brand-resource-center/',
    sourceLabel: 'Google Brand Resource Center · Lockedown SEO',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Four-colour logotype identity; web product surfaces rely on Material tokens while the G mark uses the 500 quartet.'
  },
  {
    id: 'apple',
    brand: 'Apple',
    category: 'Technology',
    primaryColor: '#000000',
    colors: [
      { hex: '#000000', name: 'Apple Black', role: 'Primary Mark' },
      { hex: '#A6B1B7', name: 'Aluminum Silver', role: 'Secondary Neutral' },
      { hex: '#F5F5F7', name: 'Hardware Light Surface', role: 'UI Background' },
      { hex: '#007AFF', name: 'HIG System Blue (Light)', role: 'UI Accent' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://developer.apple.com/design/human-interface-guidelines/color',
    sourceLabel: 'Apple Human Interface Guidelines · Lockedown SEO',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Explicitly separates corporate monochrome hardware logomark tones (#000000, #A6B1B7) from adaptive OS System Colors in HIG (#007AFF light / #0A84FF dark).'
  },
  {
    id: 'microsoft',
    brand: 'Microsoft',
    category: 'Technology',
    primaryColor: '#F25022',
    colors: [
      { hex: '#F25022', name: 'Microsoft Red', role: 'Primary Square 1' },
      { hex: '#7FBA00', name: 'Microsoft Green', role: 'Primary Square 2' },
      { hex: '#00A4EF', name: 'Microsoft Blue', role: 'Primary Square 3' },
      { hex: '#FFB900', name: 'Microsoft Yellow', role: 'Primary Square 4' },
      { hex: '#737373', name: 'Corporate Neutral Gray', role: 'Wordmark Neutral' }
    ],
    sourceUrl: 'https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks',
    sourceLabel: 'Microsoft Brand & Trademark Guidelines',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Four-tile corporate symbol palette paired with neutral grey (#737373) wordmark typography.'
  },
  {
    id: 'meta',
    brand: 'Meta',
    category: 'Technology',
    primaryColor: '#0668E1',
    colors: [
      { hex: '#0668E1', name: 'Meta Blue', role: 'Primary' },
      { hex: '#00C6FF', name: 'Sky Gradient Highlight', role: 'Accent' },
      { hex: '#1B1B1B', name: 'Deep Charcoal', role: 'Neutral Ink' }
    ],
    sourceUrl: 'https://about.meta.com/brand/',
    sourceLabel: 'Meta Brand Resource Center',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Corporate Meta infinity symbol blue distinct from individual app palettes (Facebook, Instagram, WhatsApp).'
  },
  {
    id: 'ibm',
    brand: 'IBM',
    category: 'Technology',
    primaryColor: '#0F62FE',
    colors: [
      { hex: '#0F62FE', name: 'IBM Blue 60', role: 'Primary' },
      { hex: '#161616', name: 'Carbon Gray 100', role: 'Dark Ink' },
      { hex: '#FFFFFF', name: 'White', role: 'Surface' }
    ],
    sourceUrl: 'https://carbondesignsystem.com/elements/color/overview/',
    sourceLabel: 'IBM Carbon Design System Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Modern Carbon UI blue (#0F62FE), distinct from IBM 8-bar legacy print blue.',
    historical: [
      { era: 'Legacy Corporate Blue', colors: [{ hex: '#1F70C1', name: 'IBM Classic Blue', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'nvidia',
    brand: 'NVIDIA',
    category: 'Technology',
    primaryColor: '#76B900',
    colors: [
      { hex: '#76B900', name: 'NVIDIA Green', role: 'Primary' },
      { hex: '#1E1E1E', name: 'Hardware Charcoal', role: 'Dark Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://www.nvidia.com/',
    sourceLabel: 'NVIDIA Brand References',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Signature NVIDIA bright chartreuse-green paired against matte charcoal hardware panels.'
  },
  {
    id: 'intel',
    brand: 'Intel',
    category: 'Technology',
    primaryColor: '#0071C5',
    colors: [
      { hex: '#0071C5', name: 'Intel Classic Blue', role: 'Primary' },
      { hex: '#00C7FD', name: 'Spark Cyan Accent', role: 'Accent' }
    ],
    sourceUrl: 'https://www.intel.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Classic Intel blue anchored by neon cyan highlights.'
  },
  {
    id: 'amd',
    brand: 'AMD',
    category: 'Technology',
    primaryColor: '#ED1C24',
    colors: [
      { hex: '#ED1C24', name: 'Radeon / AMD Red', role: 'Accent' },
      { hex: '#000000', name: 'AMD Black', role: 'Primary Mark' }
    ],
    sourceUrl: 'https://www.amd.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Monochrome corporate arrow mark with red enthusiast product accents.'
  },

  // --- SOFTWARE & DEVELOPER ---
  {
    id: 'github',
    brand: 'GitHub',
    category: 'Software & Developer',
    primaryColor: '#24292E',
    colors: [
      { hex: '#24292E', name: 'GitHub Charcoal', role: 'Primary' },
      { hex: '#0FBF3E', name: 'GitHub Brand Green', role: 'Accent / Toolkit' },
      { hex: '#0969DA', name: 'Primer Link Blue', role: 'UI Interactive' },
      { hex: '#F6F8FA', name: 'Primer Canvas Subtle', role: 'Light Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://github.com/logos',
    sourceLabel: 'GitHub Logos & Brand Toolkit',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Invertocat mark relies on #24292E/#FFFFFF; Primer web UI uses green #2EA043 and blue #0969DA.'
  },
  {
    id: 'notion',
    brand: 'Notion',
    category: 'Software & Developer',
    primaryColor: '#000000',
    colors: [
      { hex: '#000000', name: 'Notion Ink Black', role: 'Primary' },
      { hex: '#37352F', name: 'Warm Ink', role: 'Body Typography' },
      { hex: '#F7F6F3', name: 'Notion Paper Cream', role: 'Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Ground' }
    ],
    sourceUrl: 'https://www.notion.so/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Warm grayscale editorial paper system anchoring the monochrome cube mark.'
  },
  {
    id: 'linear',
    brand: 'Linear',
    category: 'Software & Developer',
    primaryColor: '#5E6AD2',
    colors: [
      { hex: '#5E6AD2', name: 'Linear Indigo', role: 'Primary Accent' },
      { hex: '#08090A', name: 'Linear Obsidian', role: 'Dark Canvas' },
      { hex: '#F7F8F8', name: 'Foreground Mist', role: 'Light Text' }
    ],
    sourceUrl: 'https://linear.app/',
    sourceLabel: 'Published Design Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Deep dark-mode surface tokens accented by desaturated indigo.'
  },
  {
    id: 'vercel',
    brand: 'Vercel',
    category: 'Software & Developer',
    primaryColor: '#000000',
    colors: [
      { hex: '#000000', name: 'Vercel Black', role: 'Primary' },
      { hex: '#FFFFFF', name: 'Pure White', role: 'Contrast' },
      { hex: '#0070F3', name: 'Geist Blue', role: 'Interactive Accent' }
    ],
    sourceUrl: 'https://vercel.com/',
    sourceLabel: 'Published Design Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Stark black/white triangle logotype paired with Geist UI blue.'
  },
  {
    id: 'atlassian',
    brand: 'Atlassian',
    category: 'Software & Developer',
    primaryColor: '#0052CC',
    colors: [
      { hex: '#0052CC', name: 'Atlassian Blue', role: 'Primary' },
      { hex: '#2684FF', name: 'Sky Accent Blue', role: 'Secondary' }
    ],
    sourceUrl: 'https://atlassian.design/',
    sourceLabel: 'Atlassian Brand Color Ref',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'High-contrast Pacific Blue primary anchor for Jira, Confluence, and Trello systems.'
  },
  {
    id: 'dropbox',
    brand: 'Dropbox',
    category: 'Software & Developer',
    primaryColor: '#0061FF',
    colors: [
      { hex: '#0061FF', name: 'Dropbox Blue', role: 'Primary' },
      { hex: '#0A1F44', name: 'Deep Navy', role: 'Secondary' },
      { hex: '#F7F5F2', name: 'Coconut Surface', role: 'Background' },
      { hex: '#1E1919', name: 'Graphite', role: 'Typography Ink' }
    ],
    sourceUrl: 'https://dropbox.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Signature electric blue paired with warm off-white Coconut paper (#F7F5F2).'
  },

  // --- ENTERTAINMENT ---
  {
    id: 'youtube',
    brand: 'YouTube',
    category: 'Entertainment',
    primaryColor: '#FF0033',
    colors: [
      { hex: '#FF0033', name: 'YouTube Red', role: 'Primary' },
      { hex: '#212121', name: 'Almost Black', role: 'Dark Ink / UI' },
      { hex: '#FFFFFF', name: 'White', role: 'Play Triangle / Light' }
    ],
    sourceUrl: 'https://www.youtube.com/howyoutubeworks/resources/brand-resources/',
    sourceLabel: 'YouTube Brand Resources',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Updated official magenta-shifted YouTube Red (#FF0033) documented on YouTube Brand Resources.',
    historical: [
      { era: '2017–2024 Classic Red', colors: [{ hex: '#FF0000', name: 'Legacy YouTube Red', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'spotify',
    brand: 'Spotify',
    category: 'Entertainment',
    primaryColor: '#1ED760',
    colors: [
      { hex: '#1ED760', name: 'Spotify Green', role: 'Primary' },
      { hex: '#191414', name: 'Spotify Black', role: 'Brand Ground' },
      { hex: '#121212', name: 'Player Dark', role: 'UI Surface' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://developer.spotify.com/documentation/design',
    sourceLabel: 'Spotify Design Guidelines · Lockedown SEO',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Vibrant Spotify Green (#1ED760) for brand identity; darker #1DB954 remains used as an accessible UI text variant.',
    historical: [
      { era: 'UI Accessible Green Variant', colors: [{ hex: '#1DB954', name: 'Deep Green', role: 'UI Variant' }] }
    ]
  },
  {
    id: 'netflix',
    brand: 'Netflix',
    category: 'Entertainment',
    primaryColor: '#E50914',
    colors: [
      { hex: '#E50914', name: 'Netflix Red', role: 'Primary' },
      { hex: '#B20710', name: 'Ribbon Shadow Red', role: 'Secondary' },
      { hex: '#000000', name: 'Black', role: 'Brand Canvas' },
      { hex: '#141414', name: 'Cinema Surface', role: 'UI Background' }
    ],
    sourceUrl: 'https://brand.netflix.com/',
    sourceLabel: 'Netflix Brand Site',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Brand red (#E50914) combined with folded N ribbon shadow (#B20710) against cinema black.'
  },
  {
    id: 'twitch',
    brand: 'Twitch',
    category: 'Entertainment',
    primaryColor: '#9146FF',
    colors: [
      { hex: '#9146FF', name: 'Twitch Purple', role: 'Primary' },
      { hex: '#F0F0FF', name: 'Ice Tint', role: 'Secondary Tint' },
      { hex: '#000000', name: 'Black', role: 'Brand Ink' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://brand.twitch.tv/',
    sourceLabel: 'Twitch Brand Assets',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Official Glitch Purple (#9146FF) and high-contrast monochrome support tokens.'
  },
  {
    id: 'disney-plus',
    brand: 'Disney+',
    category: 'Entertainment',
    primaryColor: '#113CCF',
    colors: [
      { hex: '#113CCF', name: 'Disney+ Royal Blue', role: 'Primary' },
      { hex: '#1A1D29', name: 'Midnight Navy', role: 'Dark Surface' }
    ],
    sourceUrl: 'https://www.disneyplus.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Deep streaming cobalt accent paired with midnight slate app background.'
  },
  {
    id: 'hulu',
    brand: 'Hulu',
    category: 'Entertainment',
    primaryColor: '#1CE783',
    colors: [
      { hex: '#1CE783', name: 'Hulu Green', role: 'Primary' },
      { hex: '#040405', name: 'Rich Obsidian', role: 'Dark Surface' }
    ],
    sourceUrl: 'https://www.hulu.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'High-luminance neon mint green over pure obsidian chrome.'
  },
  {
    id: 'vimeo',
    brand: 'Vimeo',
    category: 'Entertainment',
    primaryColor: '#1AB7EA',
    colors: [
      { hex: '#1AB7EA', name: 'Vimeo Blue', role: 'Primary' },
      { hex: '#162221', name: 'Dark Forest Teal', role: 'Secondary Dark' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Crisp cerulean video mark paired with deep charcoal-teal.'
  },
  {
    id: 'soundcloud',
    brand: 'SoundCloud',
    category: 'Entertainment',
    primaryColor: '#FF5500',
    colors: [
      { hex: '#FF5500', name: 'SoundCloud Orange', role: 'Primary' },
      { hex: '#FF7700', name: 'Bright Gradient Top', role: 'Secondary' },
      { hex: '#FF3300', name: 'Deep Waveform Orange', role: 'Accent' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Audio waveform orange spectrum documented on Lockedown SEO.'
  },

  // --- DESIGN TOOLS ---
  {
    id: 'figma',
    brand: 'Figma',
    category: 'Design Tools',
    primaryColor: '#F24E1E',
    colors: [
      { hex: '#F24E1E', name: 'Figma Red-Orange', role: 'Primary Glyph' },
      { hex: '#FF7262', name: 'Figma Coral', role: 'Glyph Accent' },
      { hex: '#A259FF', name: 'Figma Purple', role: 'Glyph Accent' },
      { hex: '#1ABCFE', name: 'Figma Cyan Blue', role: 'Glyph Accent' },
      { hex: '#0ACF83', name: 'Figma Emerald', role: 'Glyph Accent' }
    ],
    sourceUrl: 'https://www.figma.com/',
    sourceLabel: 'Published Design Reference (Figma Mark)',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Five-shape Figma icon palette distinct from editor neutral UI chrome.'
  },
  {
    id: 'adobe',
    brand: 'Adobe',
    category: 'Design Tools',
    primaryColor: '#EB1000',
    colors: [
      { hex: '#EB1000', name: 'Adobe Spectrum Red', role: 'Primary' },
      { hex: '#000000', name: 'Black', role: 'Neutral Ink' },
      { hex: '#FFFFFF', name: 'White', role: 'Contrast' }
    ],
    sourceUrl: 'https://www.adobe.com/',
    sourceLabel: 'Published Brand Color Archive (Adobe Spectrum)',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Corporate Adobe Red (#EB1000); legacy logomarks also appear as #ED2224 / #FF0000.',
    historical: [
      { era: 'Legacy Corporate Red', colors: [{ hex: '#FF0000', name: 'Classic Adobe Red', role: 'Historical Primary' }] }
    ]
  },
  {
    id: 'canva',
    brand: 'Canva',
    category: 'Design Tools',
    primaryColor: '#00C4CC',
    colors: [
      { hex: '#00C4CC', name: 'Canva Turquoise', role: 'Primary' },
      { hex: '#7D2AE8', name: 'Canva Purple', role: 'Secondary Accent' }
    ],
    sourceUrl: 'https://www.canva.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Core Aqua Turquoise anchored by violet UI accents.'
  },
  {
    id: 'dribbble',
    brand: 'Dribbble',
    category: 'Design Tools',
    primaryColor: '#EA4C89',
    colors: [
      { hex: '#EA4C89', name: 'Dribbble Pink', role: 'Primary' },
      { hex: '#C32361', name: 'Deep Rose', role: 'Secondary' },
      { hex: '#0D0C22', name: 'Midnight Ink', role: 'Brand Text' },
      { hex: '#9BA5A8', name: 'Slate Neutral', role: 'Secondary Neutral' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Iconic basketball rose-pink (#EA4C89) paired with deep indigo-black ink (#0D0C22).'
  },
  {
    id: 'behance',
    brand: 'Behance',
    category: 'Design Tools',
    primaryColor: '#1769FF',
    colors: [
      { hex: '#1769FF', name: 'Behance Blue', role: 'Primary' },
      { hex: '#191919', name: 'Portfolio Charcoal', role: 'Dark Ink' }
    ],
    sourceUrl: 'https://www.behance.net/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'High-saturation Behance Blue showcase badge tone over crisp charcoal.'
  },

  // --- E-COMMERCE ---
  {
    id: 'amazon',
    brand: 'Amazon',
    category: 'E-commerce',
    primaryColor: '#FF9900',
    colors: [
      { hex: '#FF9900', name: 'Amazon Smile Orange', role: 'Primary Accent' },
      { hex: '#232F3E', name: 'Squid Ink Navy', role: 'Secondary Header' },
      { hex: '#00A7CE', name: 'Alexa Cyan Accent', role: 'Device Accent' },
      { hex: '#FFFFFF', name: 'White', role: 'Ground' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Iconic smile-arrow orange paired with deep Squid Ink navy navigation.'
  },
  {
    id: 'shopify',
    brand: 'Shopify',
    category: 'E-commerce',
    primaryColor: '#008060',
    colors: [
      { hex: '#008060', name: 'Shopify Emerald', role: 'Primary' },
      { hex: '#004C3F', name: 'Deep Spruce', role: 'Secondary Dark' },
      { hex: '#95BF47', name: 'Shopping Bag Green', role: 'Mark Accent' },
      { hex: '#FBF7ED', name: 'Warm Cream', role: 'Surface' },
      { hex: '#303030', name: 'Polaris Ink', role: 'Text Ink' }
    ],
    sourceUrl: 'https://www.shopify.com/news/media-assets',
    sourceLabel: 'Shopify Press & Brand Guidelines',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Distinguishes classic bright shopping bag green (#95BF47) from modern Shopify Emerald (#008060) & Polaris merchant UI tokens.'
  },
  {
    id: 'airbnb',
    brand: 'Airbnb',
    category: 'E-commerce',
    primaryColor: '#FF5A5F',
    colors: [
      { hex: '#FF5A5F', name: 'Rausch Coral', role: 'Primary' },
      { hex: '#00A699', name: 'Babu Teal', role: 'Secondary' },
      { hex: '#FC642D', name: 'Arches Orange', role: 'Accent' },
      { hex: '#484848', name: 'Hof Charcoal', role: 'Typography Ink' }
    ],
    sourceUrl: 'https://airbnb.design/',
    sourceLabel: 'Airbnb Design Language Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Signature warm Rausch coral paired with cool Babu teal and neutral Hof ink.'
  },
  {
    id: 'etsy',
    brand: 'Etsy',
    category: 'E-commerce',
    primaryColor: '#F1641E',
    colors: [
      { hex: '#F1641E', name: 'Etsy Terracotta Orange', role: 'Primary' },
      { hex: '#222222', name: 'Charcoal', role: 'Ink' }
    ],
    sourceUrl: 'https://www.etsy.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Craft-forward orange wordmark paired with dark charcoal.'
  },
  {
    id: 'ebay',
    brand: 'eBay',
    category: 'E-commerce',
    primaryColor: '#E53238',
    colors: [
      { hex: '#E53238', name: 'eBay Red', role: 'Primary Letter E' },
      { hex: '#0064D3', name: 'eBay Blue', role: 'Primary Letter B' },
      { hex: '#F5AF02', name: 'eBay Amber', role: 'Primary Letter A' },
      { hex: '#86B817', name: 'eBay Leaf Green', role: 'Primary Letter Y' }
    ],
    sourceUrl: 'https://www.ebay.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Four-colour wordmark quartet representing marketplace breadth.'
  },
  {
    id: 'walmart',
    brand: 'Walmart',
    category: 'E-commerce',
    primaryColor: '#0071CE',
    colors: [
      { hex: '#0071CE', name: 'Walmart True Blue', role: 'Primary' },
      { hex: '#FFC220', name: 'Spark Yellow', role: 'Accent' }
    ],
    sourceUrl: 'https://www.walmart.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'True Blue wordmark anchored by warm Spark Yellow emblem.'
  },

  // --- FINANCE & PAYMENTS ---
  {
    id: 'stripe',
    brand: 'Stripe',
    category: 'Finance & Payments',
    primaryColor: '#635BFF',
    colors: [
      { hex: '#635BFF', name: 'Stripe Blurple', role: 'Primary' },
      { hex: '#0A2540', name: 'Deep Slate Navy', role: 'Secondary' },
      { hex: '#00D4FF', name: 'Diagonal Cyan', role: 'Accent' },
      { hex: '#FFFFFF', name: 'White', role: 'Ground' }
    ],
    sourceUrl: 'https://stripe.com/newsroom',
    sourceLabel: 'Stripe Brand Assets',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Official Stripe Blurple (#635BFF) paired with dark slate navy (#0A2540) and cyan highlights.'
  },
  {
    id: 'paypal',
    brand: 'PayPal',
    category: 'Finance & Payments',
    primaryColor: '#003087',
    colors: [
      { hex: '#003087', name: 'Pay Navy Blue', role: 'Primary' },
      { hex: '#009CDE', name: 'Pal Sky Blue', role: 'Secondary' },
      { hex: '#012169', name: 'Deep Royal Navy', role: 'Accent' }
    ],
    sourceUrl: 'https://newsroom.paypal-corp.com/',
    sourceLabel: 'PayPal Newsroom Media Resources',
    sourceType: 'official',
    verificationStatus: 'Official brand guidelines',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Signature overlapping PayPal monogram dark and sky blues.'
  },
  {
    id: 'visa',
    brand: 'Visa',
    category: 'Finance & Payments',
    primaryColor: '#1336CC',
    colors: [
      { hex: '#1336CC', name: 'Visa Blue', role: 'Primary' },
      { hex: '#FCC116', name: 'Visa Gold', role: 'Accent' },
      { hex: '#1A1F71', name: 'Heritage Blue', role: 'Historical / Secondary' }
    ],
    sourceUrl: 'https://usa.visa.com/',
    sourceLabel: 'Published Brand Color Archive',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Includes both modern saturated Visa Blue (#1336CC) and heritage navy (#1A1F71).'
  },
  {
    id: 'mastercard',
    brand: 'Mastercard',
    category: 'Finance & Payments',
    primaryColor: '#EB001B',
    colors: [
      { hex: '#EB001B', name: 'Mastercard Red', role: 'Primary Left Disc' },
      { hex: '#F79E1B', name: 'Mastercard Amber', role: 'Primary Right Disc' },
      { hex: '#FF5F00', name: 'Overlap Orange', role: 'Intersection Accent' }
    ],
    sourceUrl: 'https://www.mastercard.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Interlocking crimson and yellow-amber circles meeting in optical orange (#FF5F00).'
  },
  {
    id: 'wise',
    brand: 'Wise',
    category: 'Finance & Payments',
    primaryColor: '#9FE870',
    colors: [
      { hex: '#9FE870', name: 'Wise Bright Green', role: 'Primary' },
      { hex: '#163300', name: 'Deep Forest Green', role: 'Contrast Ink' }
    ],
    sourceUrl: 'https://wise.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: '2023+ Wise global rebrand lime green over dark forest ink.'
  },
  {
    id: 'cash-app',
    brand: 'Cash App',
    category: 'Finance & Payments',
    primaryColor: '#00D632',
    colors: [
      { hex: '#00D632', name: 'Cash Green', role: 'Primary' },
      { hex: '#FFFFFF', name: 'Dollar White', role: 'Contrast Mark' }
    ],
    sourceUrl: 'https://cash.app/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Electric money green square enclosing white dollar glyph.'
  },

  // --- GAMING ---
  {
    id: 'playstation',
    brand: 'PlayStation',
    category: 'Gaming',
    primaryColor: '#00439C',
    colors: [
      { hex: '#00439C', name: 'PlayStation Blue', role: 'Primary' },
      { hex: '#003791', name: 'PS4 Heritage Blue', role: 'Secondary' },
      { hex: '#000000', name: 'Console Black', role: 'Neutral' },
      { hex: '#FFFFFF', name: 'DualSense White', role: 'Surface' }
    ],
    sourceUrl: 'https://www.playstation.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Primary royal blue brand lighting paired with black/white console identity.'
  },
  {
    id: 'xbox',
    brand: 'Xbox',
    category: 'Gaming',
    primaryColor: '#107C10',
    colors: [
      { hex: '#107C10', name: 'Xbox Green', role: 'Primary' },
      { hex: '#9BF00B', name: 'Neon Spark Green', role: 'Accent' },
      { hex: '#0E0E10', name: 'Console Dark', role: 'Surface' }
    ],
    sourceUrl: 'https://news.xbox.com/',
    sourceLabel: 'Published Brand Color Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Classic Xbox emblem green accented by energetic neon yellow-green on dark consoles.'
  },
  {
    id: 'nintendo',
    brand: 'Nintendo',
    category: 'Gaming',
    primaryColor: '#E4000F',
    colors: [
      { hex: '#E4000F', name: 'Nintendo Red', role: 'Primary' },
      { hex: '#EB4144', name: 'Switch Neon Red', role: 'Hardware Accent' },
      { hex: '#00B8DB', name: 'Switch Neon Blue', role: 'Hardware Accent' },
      { hex: '#FFFFFF', name: 'Logo White', role: 'Contrast' }
    ],
    sourceUrl: 'https://www.nintendo.com/',
    sourceLabel: 'Published Brand Guidelines Reference',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: LAST_AUDIT_DATE,
    notes: 'Corporate Nintendo racetrack red paired with modern Switch Joy-Con accents.'
  },
  {
    id: 'steam',
    brand: 'Steam',
    category: 'Gaming',
    primaryColor: '#171A21',
    colors: [
      { hex: '#171A21', name: 'Steam Abyss', role: 'Primary Dark' },
      { hex: '#1B2838', name: 'Steam Client Navy', role: 'UI Surface' },
      { hex: '#66C0F4', name: 'Steam Highlight Cyan', role: 'Interactive Accent' },
      { hex: '#2A475E', name: 'Steam Slate Blue', role: 'Secondary Surface' },
      { hex: '#C7D5E0', name: 'Soft Mist', role: 'Text Contrast' }
    ],
    sourceUrl: LOCKEDOWN_URL,
    sourceLabel: 'Lockedown SEO Social Media Colors',
    sourceType: 'secondary',
    verificationStatus: 'Published secondary reference',
    lastVerified: '2026-08-03',
    notes: 'Dark oceanic client chrome punctuated by sky-blue focus highlights.'
  }
];

function formatRgbString(hex) {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

// Precompute normalized records and OKLab caches once on module load
const LAB_CACHE = new Map();
const SIMILARITY_CACHE = new Map();

function cachedLab(hex) {
  let v = LAB_CACHE.get(hex);
  if (!v) {
    v = rgbToOklab(hexToRgb(hex));
    LAB_CACHE.set(hex, v);
  }
  return v;
}

function fastLabDist(hexA, hexB) {
  if (hexA === hexB) return 0;
  const a = cachedLab(hexA);
  const b = cachedLab(hexB);
  const dL = a.L - b.L;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return Math.sqrt(dL * dL + da * da + db * db) * 100;
}

export const BRAND_ARCHIVE = RAW_BRAND_RECORDS.map(record => {
  const colors = record.colors.map(c => {
    const hex = normalizeHex(c.hex) || c.hex;
    cachedLab(hex);
    return {
      hex,
      rgb: formatRgbString(hex),
      name: c.name,
      role: c.role || 'Brand Color'
    };
  });
  const primaryColor = normalizeHex(record.primaryColor) || colors[0].hex;
  const hsl = rgbToHsl(hexToRgb(primaryColor));
  const historical = (record.historical || []).map(h => ({
    era: h.era,
    colors: h.colors.map(hc => {
      const hh = normalizeHex(hc.hex) || hc.hex;
      return { hex: hh, rgb: formatRgbString(hh), name: hc.name, role: hc.role || 'Historical' };
    })
  }));
  const searchTokens = [
    record.brand,
    record.category,
    record.sourceLabel,
    record.verificationStatus,
    record.notes || '',
    ...colors.flatMap(c => [c.hex, c.hex.slice(1), c.name, c.role]),
    ...historical.flatMap(h => [h.era, ...h.colors.flatMap(hc => [hc.hex, hc.name])])
  ].join(' ').toLowerCase();

  return {
    ...record,
    primaryColor,
    hue: Math.round(hsl.s < 8 ? 215 : hsl.h),
    colors,
    historical,
    hexList: colors.map(c => c.hex),
    sourceMeta: BRAND_SOURCE_TYPES[record.sourceType] || BRAND_SOURCE_TYPES.secondary,
    searchIndex: searchTokens
  };
});

/**
 * Multi-facet perceptual OKLab similarity comparison across documented brands.
 * Distinguishes exact HEX matches from close perceptual similarity and separates
 * single-colour role matches from whole-palette proximity.
 */
export function matchBrandArchive(targetHex, {
  scope = 'all', // 'all' | 'primary' | 'palette'
  refPalette = null,
  limit = 6
} = {}) {
  const safe = normalizeHex(targetHex);
  if (!safe) return [];
  const paletteKey = Array.isArray(refPalette) && refPalette.length ? refPalette.join(',') : '';
  const cacheKey = `${safe}|${scope}|${limit}|${paletteKey}`;
  if (SIMILARITY_CACHE.has(cacheKey)) return SIMILARITY_CACHE.get(cacheKey);

  const compSet = Array.isArray(refPalette) && refPalette.length
    ? Array.from(new Set([safe, ...refPalette.map(h => normalizeHex(h)).filter(Boolean)])).slice(0, 6)
    : [safe];

  const scored = BRAND_ARCHIVE.map(entry => {
    let bestColor = entry.colors[0];
    let bestColorDist = Infinity;
    for (const c of entry.colors) {
      const d = fastLabDist(safe, c.hex);
      if (d < bestColorDist) {
        bestColorDist = d;
        bestColor = c;
      }
    }

    const primaryColorObj = entry.colors.find(c => c.hex === entry.primaryColor) || entry.colors[0];
    const primaryDist = fastLabDist(safe, entry.primaryColor);

    // Symmetric mean min-ΔE for full-palette similarity (prevents 1 shared white/black from dominating)
    let sumBrandToTarget = 0;
    for (const bc of entry.colors) {
      let minD = Infinity;
      for (const tc of compSet) {
        const d = fastLabDist(bc.hex, tc);
        if (d < minD) minD = d;
      }
      sumBrandToTarget += minD;
    }
    let sumTargetToBrand = 0;
    for (const tc of compSet) {
      let minD = Infinity;
      for (const bc of entry.colors) {
        const d = fastLabDist(tc, bc.hex);
        if (d < minD) minD = d;
      }
      sumTargetToBrand += minD;
    }
    const paletteMeanDist = (sumBrandToTarget / entry.colors.length + sumTargetToBrand / compSet.length) / 2;

    const activeColor = scope === 'primary' ? primaryColorObj : bestColor;
    const rankMetric = scope === 'primary'
      ? primaryDist
      : scope === 'palette'
        ? paletteMeanDist
        : bestColorDist;

    const exactHexMatch = bestColorDist === 0 || primaryDist === 0;
    const isExactMatch = scope === 'primary' ? primaryDist === 0 : (scope === 'all' && bestColorDist === 0);
    const roundedDE = Number(rankMetric.toFixed(1));
    const singleDE = Number(bestColorDist.toFixed(1));
    const palDE = Number(paletteMeanDist.toFixed(1));

    let specificityLabel = deltaELabel(roundedDE);
    if (isExactMatch) specificityLabel = 'Exact HEX match';
    else if (roundedDE < 2.5) specificityLabel = 'Near-exact match';
    else if (scope === 'palette') {
      specificityLabel = palDE < 10 ? 'Strong palette alignment' : palDE < 18 ? 'Partial palette overlap' : 'Low full-palette overlap';
    } else if (exactHexMatch && scope === 'all') {
      specificityLabel = `Exact match (${bestColor.role})`;
    }

    const comparisonNote = scope === 'palette'
      ? `Full-palette mean ΔE ${palDE} across ${entry.colors.length} brand vs ${compSet.length} active colours`
      : scope === 'primary'
        ? `Primary color ΔE ${Number(primaryDist.toFixed(1))} · Palette mean ΔE ${palDE}`
        : `Single-color match (${bestColor.role}: ΔE ${singleDE}) · Full palette mean ΔE ${palDE}`;

    return {
      id: entry.id,
      brand: entry.brand,
      category: entry.category,
      hue: entry.hue,
      primaryColor: entry.primaryColor,
      matchHex: activeColor.hex,
      matchName: activeColor.name,
      matchRole: activeColor.role,
      palette: entry.hexList,
      colors: entry.colors,
      deltaE: roundedDE,
      primaryDeltaE: Number(primaryDist.toFixed(1)),
      paletteDeltaE: palDE,
      isExactMatch,
      label: specificityLabel,
      comparisonNote,
      sourceUrl: entry.sourceUrl,
      sourceLabel: entry.sourceLabel,
      sourceType: entry.sourceType,
      verificationStatus: entry.verificationStatus,
      lastVerified: entry.lastVerified
    };
  });

  scored.sort((a, b) => a.deltaE - b.deltaE || a.primaryDeltaE - b.primaryDeltaE || a.brand.localeCompare(b.brand));
  const top = scored.slice(0, limit);
  if (SIMILARITY_CACHE.size > 120) SIMILARITY_CACHE.clear();
  SIMILARITY_CACHE.set(cacheKey, top);
  return top;
}

export function getBrandById(id) {
  return BRAND_ARCHIVE.find(b => b.id === id) || null;
}

/**
 * Computes distance for a given brand against an active HEX for sorting in Archive UI.
 */
export function brandDistanceToHex(brandEntry, targetHex) {
  const safe = normalizeHex(targetHex);
  if (!safe || !brandEntry) return 999;
  let best = Infinity;
  for (const c of brandEntry.colors) {
    const d = fastLabDist(safe, c.hex);
    if (d < best) best = d;
  }
  return Number(best.toFixed(1));
}

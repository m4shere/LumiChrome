/* ============================================================
   LUMICHROME — Brand Color Reference Dataset
   Publicly documented brand colour references for perceptual
   comparison (OKLab ΔE). Extensible via registerBrandColors().
   ============================================================ */

import { oklabDistance, normalizeHex } from '../color.js';
import { deltaELabel } from './similarity-engine.js';

export const BRAND_COLOR_REFS = [
  { brand: 'Spotify', colors: ['#1DB954', '#191414'], category: 'Media & Audio' },
  { brand: 'Google', colors: ['#4285F4', '#EA4335', '#FBBC05', '#34A853'], category: 'Technology' },
  { brand: 'Apple', colors: ['#000000', '#A2AAAD', '#FFFFFF'], category: 'Technology' },
  { brand: 'Microsoft', colors: ['#F25022', '#7FBA00', '#00A4EF', '#FFB900'], category: 'Technology' },
  { brand: 'Meta / Facebook', colors: ['#1877F2', '#FFFFFF'], category: 'Social' },
  { brand: 'Instagram', colors: ['#E4405F', '#833AB4', '#FCAF45'], category: 'Social' },
  { brand: 'YouTube', colors: ['#FF0000', '#282828'], category: 'Video' },
  { brand: 'X / Twitter', colors: ['#000000', '#1DA1F2'], category: 'Social' },
  { brand: 'TikTok', colors: ['#FE2C55', '#25F4EE', '#010101'], category: 'Social' },
  { brand: 'LinkedIn', colors: ['#0A66C2', '#FFFFFF'], category: 'Professional' },
  { brand: 'Discord', colors: ['#5865F2', '#23272A'], category: 'Community' },
  { brand: 'GitHub', colors: ['#24292F', '#2DA44E'], category: 'Developer' },
  { brand: 'Notion', colors: ['#000000', '#FFFFFF', '#E16259'], category: 'Workspace' },
  { brand: 'Linear', colors: ['#5E6AD2', '#191A23'], category: 'Product' },
  { brand: 'Vercel', colors: ['#000000', '#FFFFFF'], category: 'Developer' },
  { brand: 'Shopify', colors: ['#95BF47', '#5E8E3E', '#212B35'], category: 'Commerce' },
  { brand: 'Amazon', colors: ['#FF9900', '#232F3E'], category: 'Commerce' },
  { brand: 'Adobe', colors: ['#FF0000', '#2C2C2C'], category: 'Creative' },
  { brand: 'Dribbble', colors: ['#EA4C89', '#0D0C22'], category: 'Design Community' },
  { brand: 'Behance', colors: ['#1769FF', '#191919'], category: 'Design Community' },
  { brand: 'Pinterest', colors: ['#E60023', '#FFFFFF'], category: 'Discovery' },
  { brand: 'Reddit', colors: ['#FF4500', '#1A1A1B'], category: 'Community' },
  { brand: 'Snapchat', colors: ['#FFFC00', '#000000'], category: 'Social' },
  { brand: 'Zoom', colors: ['#2D8CFF', '#FFFFFF'], category: 'Communication' },
  { brand: 'Atlassian', colors: ['#0052CC', '#2684FF'], category: 'Workspace' },
  { brand: 'Trello', colors: ['#0079BF', '#5AAC44'], category: 'Workspace' },
  { brand: 'Asana', colors: ['#F06A6A', '#273240'], category: 'Workspace' },
  { brand: 'NVIDIA', colors: ['#76B900', '#1A1A1A'], category: 'Hardware' },
  { brand: 'Intel', colors: ['#0071C5', '#00C7FD'], category: 'Hardware' },
  { brand: 'AMD', colors: ['#ED1C24', '#000000'], category: 'Hardware' },
  { brand: 'PayPal', colors: ['#003087', '#0079C1'], category: 'Fintech' },
  { brand: 'Visa', colors: ['#1A1F71', '#F7B600'], category: 'Fintech' },
  { brand: 'Mastercard', colors: ['#EB001B', '#F79E1B'], category: 'Fintech' },
  { brand: 'Uber', colors: ['#000000', '#276EF1'], category: 'Mobility' },
  { brand: 'Lyft', colors: ['#FF00BF', '#11111F'], category: 'Mobility' },
  { brand: 'FedEx', colors: ['#4D148C', '#FF6600'], category: 'Logistics' },
  { brand: 'Nike', colors: ['#111111', '#F5F5F5'], category: 'Apparel' },
  { brand: 'Adidas', colors: ['#000000', '#FFFFFF'], category: 'Apparel' },
  { brand: 'Puma', colors: ['#E31837', '#191919'], category: 'Apparel' },
  { brand: 'Pepsi', colors: ['#004B93', '#E32934'], category: 'Beverage' },
  { brand: 'Coca-Cola', colors: ['#F40009', '#FFFFFF'], category: 'Beverage' },
  { brand: 'McDonald’s', colors: ['#FFC72C', '#DA291C'], category: 'Food & Beverage' },
  { brand: 'Burger King', colors: ['#D62300', '#FF8732', '#F5EBDC'], category: 'Food & Beverage' },
  { brand: 'IKEA', colors: ['#0058A3', '#FFDB00'], category: 'Retail & Home' },
  { brand: 'IBM', colors: ['#0F62FE', '#161616'], category: 'Technology' },
  { brand: 'Twitch', colors: ['#9146FF', '#18181B'], category: 'Streaming' },
  { brand: 'Slack', colors: ['#4A154B', '#36C5F0', '#2EB67D', '#ECB22E', '#E01E5A'], category: 'Workspace' },
  { brand: 'Stripe', colors: ['#635BFF', '#0A2540'], category: 'Fintech' },
  { brand: 'Figma', colors: ['#F24E1E', '#A259FF', '#1ABCFE', '#0ACF83'], category: 'Design Tools' },
  { brand: 'Netflix', colors: ['#E50914', '#141414'], category: 'Entertainment' },
  { brand: 'UPS', colors: ['#351C15', '#FFB500'], category: 'Logistics' },
  { brand: 'Target', colors: ['#CC0000', '#FFFFFF'], category: 'Retail' },
  { brand: 'Airbnb', colors: ['#FF5A5F', '#00A699'], category: 'Travel' },
  { brand: 'Dropbox', colors: ['#0061FF', '#1E1919'], category: 'Cloud Storage' },
  { brand: 'Canva', colors: ['#00C4CC', '#7D2AE8'], category: 'Design Tools' },
  { brand: 'Mailchimp', colors: ['#FFE01B', '#241C15'], category: 'Marketing' },
  { brand: 'Starbucks', colors: ['#00704A', '#1E3932'], category: 'Food & Beverage' }
];

export function registerBrandColors(entries = []) {
  for (const e of entries) {
    if (e?.brand && Array.isArray(e.colors) && e.colors.length) {
      BRAND_COLOR_REFS.push(e);
    }
  }
}

export function findSimilarBrands(targetHex, limit = 6) {
  const safe = normalizeHex(targetHex);
  if (!safe) return [];
  return BRAND_COLOR_REFS
    .map(b => {
      let bestHex = b.colors[0];
      let bestDist = Infinity;
      for (const c of b.colors) {
        const d = oklabDistance(safe, c);
        if (d < bestDist) {
          bestDist = d;
          bestHex = c;
        }
      }
      return {
        brand: b.brand,
        category: b.category,
        matchHex: bestHex,
        palette: b.colors,
        deltaE: Number(bestDist.toFixed(1)),
        label: deltaELabel(bestDist)
      };
    })
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, limit);
}

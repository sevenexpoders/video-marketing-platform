import { describe, expect, it } from 'vitest';
import { siteConfig } from '@/lib/site-config';
import { ACCOUNT_FEATURES, FAQ, SOCIAL_PROOF, TEMPLATES, VIDEO_FEATURES } from './content';

/**
 * Guards for honest copy while video processing is in development. Update
 * a test only together with the real change it describes.
 */
describe('marketing content', () => {
  it('marks every video capability as planned until the processing engine ships', () => {
    expect(VIDEO_FEATURES).toHaveLength(9);
    expect(VIDEO_FEATURES.every((feature) => feature.status === 'planned')).toBe(true);
    expect(ACCOUNT_FEATURES.every((feature) => feature.status === 'available')).toBe(true);
  });

  it('has the three launch styles', () => {
    expect(TEMPLATES.map((template) => template.name)).toEqual(['Shop', 'Founder', 'Product']);
  });

  it('contains no invented proof', () => {
    expect(SOCIAL_PROOF).toEqual({ logos: [], testimonials: [], stats: [] });
  });

  it('names no prices, processing times or performance figures', () => {
    const copy = JSON.stringify({ VIDEO_FEATURES, ACCOUNT_FEATURES, FAQ, TEMPLATES, siteConfig });
    expect(copy).not.toMatch(/[$€£₹]\s?\d|\d+\s?(seconds|minutes|hours)\b|\d+\s?%|\d+x faster/i);
    expect(copy).not.toMatch(/\bAI\b/);
  });

  it('does not invent a contact address', () => {
    expect(siteConfig.contactEmail).toBeNull();
  });
});

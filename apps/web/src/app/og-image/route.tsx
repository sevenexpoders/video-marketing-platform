import { ImageResponse } from 'next/og';
import { OG_IMAGE } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

/**
 * The social sharing image (1200×630), drawn at build time. Served from a
 * route rather than the opengraph-image file convention, so it is only
 * referenced when a public address exists (that convention would fall back
 * to localhost URLs without one).
 */
export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px 80px',
        color: 'white',
        backgroundColor: '#060914',
        backgroundImage:
          'radial-gradient(circle at 80% 30%, rgba(106,61,240,0.55), transparent 55%), radial-gradient(circle at 95% 95%, rgba(214,58,94,0.45), transparent 50%)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundImage: 'linear-gradient(135deg, #6a3df0, #d63a5e)',
          }}
        >
          <div
            style={{
              width: 0,
              height: 0,
              marginLeft: 6,
              borderTop: '14px solid transparent',
              borderBottom: '14px solid transparent',
              borderLeft: '22px solid white',
            }}
          />
        </div>
        <div style={{ fontSize: 40, fontWeight: 700 }}>{siteConfig.name}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, maxWidth: 900 }}>
          Turn raw videos into marketing content.
        </div>
        <div style={{ fontSize: 30, color: 'rgba(255,255,255,0.75)', maxWidth: 880 }}>
          Captioned, vertical videos for social media. Early access: video creation in development.
        </div>
      </div>
    </div>,
    { width: OG_IMAGE.width, height: OG_IMAGE.height },
  );
}

import { serializeJsonLd } from '@/lib/seo/structured-data';

/** Structured data for search engines. Renders nothing when there is none. */
export function JsonLd({ data }: { data: object[] }) {
  if (data.length === 0) return null;
  return (
    <script
      type="application/ld+json"
      // Escaped by serializeJsonLd: no </script> or HTML can break out.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data.length === 1 ? data[0]! : data) }}
    />
  );
}

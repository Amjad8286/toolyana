type Schema = Record<string, unknown>;

/** Renders one or more schema.org objects as JSON-LD. */
export default function JsonLd({ data }: { data: Schema | Schema[] }) {
  const list = Array.isArray(data) ? data : [data];
  return (
    <>
      {list.map((d, i) => (
        <script
          key={i}
          type="application/ld+json"
          // JSON.stringify output with "<" escaped is safe to inline.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }}
        />
      ))}
    </>
  );
}

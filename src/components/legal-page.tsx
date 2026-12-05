import { LEGAL_DRAFT_NOTICE, type LegalSection } from "@/lib/legal/content";

/** Renders a policy or disclaimer page from structured content. */
export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <article className="legal">
      <h1 className="page-title">{title}</h1>
      <p className="draft-notice" role="note">
        {LEGAL_DRAFT_NOTICE}
      </p>
      {sections.map((s, i) => (
        <section className="legal-section" key={i}>
          <h2 className="section-title">{s.title}</h2>
          {s.paragraphs.map((p, j) => (
            <p key={j}>{p}</p>
          ))}
          {s.items && (
            <ul>
              {s.items.map((item, k) => (
                <li key={k}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}

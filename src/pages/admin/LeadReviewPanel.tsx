import { leadReview } from "@/lib/leadReview";

export function LeadReviewPanel({
  lead,
  processes,
}: {
  lead: Parameters<typeof leadReview>[0];
  processes: Parameters<typeof leadReview>[1];
}) {
  const review = leadReview(lead, processes);
  if (!review) return null;
  return (
    <details style={{ marginTop: 20, border: "1px solid var(--linje)", borderRadius: 10, padding: 14 }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>Internt underlag · {review.purpose}</summary>
      <p style={{ fontSize: 13, marginTop: 8 }}>
        Kontrollera förslagen mot kundens egna uppgifter. Inget skickas härifrån.
      </p>
      {review.process && (
        <div style={{ marginTop: 12, overflowWrap: "anywhere" }}>
          <strong>{review.process.name}</strong>
          {review.process.time && <p>Angiven tid per vecka · {review.process.time}</p>}
          {review.process.suggestion && <p>Förslag från AI-kartan · {review.process.suggestion}</p>}
        </div>
      )}
      {review.ideas.map((idea) => (
        <section key={idea.name} style={{ marginTop: 16, fontSize: 14 }}>
          <p className="vk-mono">
            {idea.source} · {idea.name}
          </p>
          <p style={{ fontWeight: 600, marginBlock: 6 }}>{idea.question}</p>
          <p>{idea.pilot}</p>
          <p style={{ marginTop: 6 }}>Mät före och efter · {idea.measure}</p>
        </section>
      ))}
      {!review.ideas.length && (
        <p>Vilket moment tar mest tid idag och hur kan vi mäta det i ett avgränsat försök?</p>
      )}
    </details>
  );
}

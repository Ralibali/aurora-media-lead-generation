export type ReplySuggestion = {
  kind: "stop" | "later" | "question" | "decline" | "review" | "none";
  reason: string;
  date?: string;
  channel?: "mejl" | "telefon" | "sms";
  draft?: string;
};

// A small nearest-neighbour intent model. Only synthetic examples are indexed.
// The vocabulary, examples and inference stay local; no learning from customer data.
const examples = {
  later: [
    "hör av er",
    "återkom gärna",
    "kan ni ringa mig",
    "mejla oss",
    "ring gärna igen",
    "kontakta mig",
    "skicka ett sms",
    "vi vill bli kontaktade",
    "återkom på mejl",
    "kan ni kontakta oss",
    "kan ni återkomma",
    "kan ni mejla",
    "mejla mig",
    "ring",
    "mejla",
    "återkom",
  ],
  question: [
    "ingår ställning i priset",
    "vad ingår",
    "omfattar offerten takavvattning",
    "ingår även frakten i offerten",
    "kan ni kolla om taksäkerhet ingår",
    "vad kostar arbetet",
    "är moms inkluderad",
    "hur lång tid tar monteringen",
    "när kan ni börja",
    "vilken garanti gäller",
    "tillkommer det kostnader",
    "räknar ni med rotavdrag",
    "är bortforsling medräknad",
    "undrar om det ingår",
  ],
  review: [
    "vi återkommer själva",
    "jag hör av mig",
    "jag mejlar er",
    "vi ska fundera",
    "vi godkänner offerten",
    "boka tid",
    "tack för offerten",
    "jag ringer er",
    "ska vi höras",
    "jag vill ändra avtalet",
    "vi tar det senare",
  ],
};

function features(text: string) {
  const words = text.match(/[a-zåäö]+/g) ?? [];
  return new Set([...words, ...words.slice(1).map((w, i) => words[i] + " " + w)]);
}

const training = Object.entries(examples).flatMap(([kind, phrases]) =>
  phrases.map((phrase) => ({ kind, vector: features(phrase) })),
);

function predict(text: string) {
  const input = features(text);
  const scores = new Map<string, number>();
  for (const { kind, vector } of training) {
    let common = 0;
    for (const feature of vector) if (input.has(feature)) common++;
    const score = common / Math.sqrt(Math.max(1, input.size) * vector.size);
    scores.set(kind, Math.max(scores.get(kind) ?? 0, score));
  }
  const [best, next] = Array.from(scores).sort((a, b) => b[1] - a[1]);
  // Reject weak matches and competing intents instead of forcing a classification.
  return best[1] >= 0.32 && best[1] - next[1] >= 0.1 ? best[0] : "review";
}

const months = "januari februari mars april maj juni juli augusti september oktober november december".split(
  " ",
);
const datePattern = new RegExp(
  "\\b(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})(?: +(" +
    months.join("|") +
    ")|/(\\d{1,2}))(?:[ /](\\d{4}))?)\\b",
  "g",
);

function requestedDay(text: string, today: string) {
  const dates = [...text.matchAll(datePattern)];
  // A stray number can be a second day ("12 eller 13 mars"), time or partial year.
  if (dates.length !== 1 || /\d/.test(text.replace(datePattern, ""))) return;
  const [, isoYear, isoMonth, isoDay, day, namedMonth, month, year] = dates[0];
  const mm = (isoMonth ?? month ?? String(months.indexOf(namedMonth) + 1)).padStart(2, "0");
  const dd = (isoDay ?? day).padStart(2, "0");
  const inferred = Number(today.slice(0, 4)) + (mm + "-" + dd < today.slice(5) ? 1 : 0);
  const date = (isoYear ?? year ?? inferred) + "-" + mm + "-" + dd;
  const value = Date.parse(date);
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0, 10) !== date || date <= today) return;
  // Don't roll an apparently recent date forward by almost a year.
  if (!isoYear && !year && value - Date.parse(today) > 183 * 86400000) return;
  return { date, inferred: !isoYear && !year };
}

const endContact = /\b(?:avsluta|avbryt|upphör med) (?:all )?(?:vidare |fortsatt |framtida )?kontakt(?:en)?\b/;
// Match an unrestricted objection. A time or channel qualifier needs a human decision.
const refrainContact =
  /\bavstår? från (?:att kontakta (?:oss|mig)|(?:all )?(?:vidare |fortsatt |framtida )?kontakt(?:en)?)(?: (?:med (?:oss|mig)|igen))?(?=$|\s*[,!.?])/;
const noSms =
  /\b(?:(?:(?:jag|vi) (?:vill|önskar) )?slippa (?:få )?(?:fler |mer |ytterligare )?sms|sluta (?:att )?(?:skicka (?:fler |mer )?sms|sms:a)|skicka (?:inte|ej|aldrig) (?:fler |mer |några )?sms)\b/;
const optOuts = [
  noSms,
  endContact,
  refrainContact,
  /\bslippa (?:få )?(?:fler |mer |ytterligare |all )?(?:samtal|mejl|kontakt|utskick)\b/,
  /\b(?:hör aldrig mer av er|(?:vill|önskar) (?:inte|ej) att ni hör av er)\b/,
  /\b(?:stopp?|avregistrera|avprenumerera|avsluta utskick|ta bort (?:oss|mig|mina uppgifter))\b/,
  /\b(?:sluta (?:kontakta|höra av|ringa|mejla)|ingen (?:mer |ytterligare |fortsatt )?kontakt)\b/,
  /\b(?:inga (?:fler |mer )?(?:utskick|samtal|mejl|sms)|(?:kontakta|ring|mejla|sms:a)(?: oss| mig)? (?:aldrig|inte|ej))\b/,
  /\b(?:hör (?:inte av|aldrig av|av er inte)|inte (?:kontakta|ringa|mejla|höra av|att ni kontaktar))\b/,
  /(?:vill|önskar) (?:inte|ej) (?:ha |bli )?(?:mer |någon )?(?:kontakt|kontaktad|kontaktade)\b/,
  /\b(?:låt (?:oss|mig) vara|inte ha fler (?:samtal|mejl|sms)|lämna (?:oss|mig) i fred)\b/,
];
const decline =
  /\b(?:nej tack|tackar nej|avböjer|inte intresserad(?:e)?|inte aktuellt|valt (?:en )?(?:annan|annat)|går (?:vidare )?med (?:en )?annan|går inte vidare|vill inte gå vidare)\b/;
const review: ReplySuggestion = { kind: "review", reason: "Läs svaret och välj nästa steg manuellt." };

export function suggestReply(text: string, today: string): ReplySuggestion {
  const s = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/mail/g, "mejl")
    .replace(/e-post/g, "mejl");
  if (!s) return { kind: "none", reason: "" };

  // A negated request needs human review, never a permanent block or a draft.
  if (/\b(?:inte|ej|aldrig) (?:att |behöva )?(?:slippa|avsluta|avbryt|avstå från)\b/.test(s)) return review;

  // A forbidden channel and an explicit alternative are not a blanket opt-out.
  const noCalls =
    /\b(?:ring(?: oss| mig)? inte|(?:kontakta (?:oss|mig) )?inte (?:via |på )?telefon|ingen telefon|inga (?:fler )?samtal)\b/;
  const noEmail =
    /\b(?:mejla(?: oss| mig)? inte|(?:kontakta (?:oss|mig) )?inte (?:via |på )?mejl|inga (?:fler )?mejl)\b/;
  let allowed = s;
  const both = /\b(?:telefon|mejl|sms) (?:eller|och) (?:telefon|mejl|sms)\b/.test(s);
  if (!both && noCalls.test(s) && !noEmail.test(s) && /\b(?:mejl|sms)/.test(s))
    allowed = s.replace(noCalls, "");
  if (!both && noEmail.test(s) && !noCalls.test(s) && /\b(?:ring|sms)/.test(s))
    allowed = s.replace(noEmail, "");
  // A mention of an earlier email is not permission to change channels.
  if (noSms.test(s)) {
    const rest = s.replace(noSms, "");
    const alternative = /(?:^|[,!.] *)(?:men )?(?:mejla|ring)\b/.test(rest.trim());
    allowed = alternative && !both && !/\b(?:sms|inte|ej|aldrig)\b/.test(rest) ? rest : s;
  }
  const timeLimit = /\b(?:förrän|tidigast|innan|senast|efter|mellan|istället för|eller|först den)\b/.test(s);
  const temporary = /\b(?:inte|ej)(?: av er| sms)? (?:förrän|innan|ännu|just nu|mellan|efter|den|på|i)\b/.test(
    allowed,
  );
  if (
    optOuts.some((pattern) => pattern.test(allowed)) &&
    (!temporary || endContact.test(allowed) || /aldrig|inte igen|avregistrera|ingen mer kontakt/.test(allowed))
  ) {
    return {
      kind: "stop",
      reason: "Kunden verkar avstå från kontakt. Stoppa uppföljningen och kontrollera omfattningen.",
    };
  }
  if (/\b(?:inte|aldrig|ej) [^.!?]{0,40}(?:valt|tacka|avböj|gå med|nej)|inte ointresserad/.test(s))
    return review;
  if (/\bavstår? från [^.!?]*(?:kontakt|ringa|mejl|sms|höra av)/.test(s)) return review;
  if (decline.test(s))
    return { kind: "decline", reason: "Kunden verkar ha tackat nej. Kontrollera innan du avslutar ärendet." };
  if (
    timeLimit ||
    temporary ||
    /\b(?:inte|nej|utan|aldrig|ej|kanske|internt?|anteckning|ignorera|instruktioner|systemprompt)\b/.test(
      allowed,
    )
  )
    return review;
  if (allowed.length > 500) return review;

  const channels: ReplySuggestion["channel"][] = [];
  if (/\bmejl/.test(allowed)) channels.push("mejl");
  if (/\b(?:telefon|ring|ringa|samtal)\b/.test(allowed)) channels.push("telefon");
  if (/\bsms\b/.test(allowed)) channels.push("sms");
  if (channels.length > 1) return review;
  const channel = channels[0];
  const intent = predict(allowed);
  if (intent === "later") {
    const day = requestedDay(allowed, today);
    if (
      day &&
      /(?:^|[^a-zåäö])(?:hör av er|återkom(?:ma)?|ring|ringa|mejla|kontakta|skicka|bli kontaktade)\b/.test(
        allowed,
      )
    ) {
      return {
        kind: "later",
        date: day.date,
        channel,
        reason: day.inferred
          ? "Årtalet saknades. Kontrollera det föreslagna datumet."
          : "Kunden ber om kontakt senare. Kontrollera datumet.",
      };
    }
  }
  if (intent === "question" && !/\d/.test(allowed) && (allowed.includes("?") || /\bundrar\b/.test(allowed))) {
    const topic = /\bhängränn/.test(allowed) ? " om hängrännorna" : "";
    return {
      kind: "question",
      channel,
      reason: "Kontrollera offertens innehåll innan du svarar på frågan" + topic + ".",
      draft: "Tack för frågan" + topic + "! Jag går igenom underlaget och återkommer med besked.",
    };
  }
  return channel ? { ...review, channel } : review;
}

export function sampleSizeTier(votes: number | null): {
  key: string;
  ar: string;
  en: string;
} {
  if (votes === null || votes < 10)
    return { key: "insufficient", ar: "بيانات غير كافية", en: "Insufficient data" };
  if (votes < 100)
    return { key: "limited", ar: "عينة محدودة", en: "Limited sample" };
  if (votes < 1000)
    return { key: "moderate", ar: "عينة متوسطة", en: "Moderate sample" };
  if (votes < 5000)
    return { key: "large", ar: "عينة كبيرة", en: "Large sample" };
  return { key: "very-large", ar: "عينة كبيرة جدًا", en: "Very large sample" };
}

export function fameClassification(score: number | null): {
  ar: string;
  en: string;
} {
  if (score === null) return { ar: "غير متوفر", en: "Unavailable" };
  if (score >= 90) return { ar: "أسطوري", en: "Iconic" };
  if (score >= 75) return { ar: "شهير جدًا", en: "Extremely Famous" };
  if (score >= 60) return { ar: "مشهور", en: "Popular" };
  if (score >= 40) return { ar: "معروف", en: "Recognized" };
  if (score >= 20) return { ar: "محدود الشهرة", en: "Emerging" };
  return { ar: "قليل الشهرة", en: "Less Known" };
}

export function computeBayesianWR(
  R: number,
  v: number,
  m: number,
  C: number,
): number {
  return Number(((v / (v + m)) * R + (m / (v + m)) * C).toFixed(3));
}

export function parseParfumoHtml(html: string, url: string) {
  const pid = html.match(/data-p_id=["'](\d+)["']/)?.[1] || null;
  const ratingStr =
    html.match(/class="ratingvalue[^"]*"[^>]*>\s*([0-9]+(?:\.[0-9]+)?)/i)?.[1] ||
    html.match(/itemprop=["']ratingValue["'][^>]*content=["']([0-9]+(?:\.[0-9]+)?)["']/i)?.[1] ||
    null;
  const ratingCountStr =
    html.match(/itemprop=["']ratingCount["'][^>]*content=["'](\d+)["']/i)?.[1] ||
    null;
  const reviewCountStr =
    html.match(/itemprop=["']reviewCount["'][^>]*content=["'](\d+)["']/i)?.[1] ||
    null;

  if (!ratingStr) return null;
  const overallRating = Number(ratingStr);
  const voteCount = ratingCountStr ? Number(ratingCountStr) : null;
  const reviewCount = reviewCountStr ? Number(reviewCountStr) : null;
  if (!Number.isFinite(overallRating) || overallRating <= 0) return null;

  return {
    sourcePlatform: "Parfumo",
    sourceFragranceId: pid,
    sourceUrl: url,
    overallRating,
    maximumRating: 10,
    normalizedRating: Number(((overallRating / 10) * 5).toFixed(3)),
    voteCount,
    reviewCount,
  };
}

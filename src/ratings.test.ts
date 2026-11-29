import { describe, expect, it } from "vitest";
import {
  computeBayesianWR,
  fameClassification,
  parseParfumoHtml,
  sampleSizeTier,
} from "./ratingsMath";

describe("rating intelligence engine", () => {
  it("computes Bayesian weighted ranking shrinking low-vote entries toward population mean", () => {
    const lowVote = computeBayesianWR(5.0, 2, 25, 3.8);
    const highVote = computeBayesianWR(4.5, 500, 25, 3.8);
    expect(lowVote).toBeLessThan(4.0);
    expect(highVote).toBeGreaterThan(4.4);
  });

  it("classifies sample sizes accurately and treats missing as insufficient", () => {
    expect(sampleSizeTier(null).key).toBe("insufficient");
    expect(sampleSizeTier(5).key).toBe("insufficient");
    expect(sampleSizeTier(45).key).toBe("limited");
    expect(sampleSizeTier(450).key).toBe("moderate");
    expect(sampleSizeTier(2500).key).toBe("large");
    expect(sampleSizeTier(6000).key).toBe("very-large");
  });

  it("classifies Atlas Fame Score and preserves missing state", () => {
    expect(fameClassification(null).ar).toBe("غير متوفر");
    expect(fameClassification(95).ar).toBe("أسطوري");
    expect(fameClassification(80).ar).toBe("شهير جدًا");
    expect(fameClassification(65).ar).toBe("مشهور");
    expect(fameClassification(45).ar).toBe("معروف");
    expect(fameClassification(25).ar).toBe("محدود الشهرة");
    expect(fameClassification(10).ar).toBe("قليل الشهرة");
  });

  it("handles zero votes and boundary thresholds in Bayesian WR and sample tiers", () => {
    expect(computeBayesianWR(4.8, 0, 25, 3.74)).toBe(3.74);
    expect(sampleSizeTier(9).key).toBe("insufficient");
    expect(sampleSizeTier(10).key).toBe("limited");
    expect(sampleSizeTier(99).key).toBe("limited");
    expect(sampleSizeTier(100).key).toBe("moderate");
    expect(sampleSizeTier(999).key).toBe("moderate");
    expect(sampleSizeTier(1000).key).toBe("large");
    expect(sampleSizeTier(4999).key).toBe("large");
    expect(sampleSizeTier(5000).key).toBe("very-large");
  });

  it("parses both span and meta itemprop ratingValue formats and skips unrated pages", () => {
    const spanHtml = `<div data-p_id="123"><span class="ratingvalue">8.2</span><meta itemprop="ratingCount" content="42"><meta itemprop="reviewCount" content="5"></div>`;
    const metaHtml = `<div itemprop="aggregateRating"><meta itemprop="ratingValue" content="7.0"><meta itemprop="ratingCount" content="3"><meta itemprop="reviewCount" content="0"></div>`;
    const unratedHtml = `<html><body><h1>Unrated Perfume</h1></body></html>`;

    const r1 = parseParfumoHtml(spanHtml, "https://www.parfumo.com/Perfumes/Test/A");
    expect(r1?.overallRating).toBe(8.2);
    expect(r1?.normalizedRating).toBe(4.1);
    expect(r1?.voteCount).toBe(42);

    const r2 = parseParfumoHtml(metaHtml, "https://www.parfumo.com/Perfumes/Test/B");
    expect(r2?.overallRating).toBe(7.0);
    expect(r2?.normalizedRating).toBe(3.5);
    expect(r2?.voteCount).toBe(3);

    expect(parseParfumoHtml(unratedHtml, "https://www.parfumo.com/Perfumes/Test/C")).toBeNull();
  });
});

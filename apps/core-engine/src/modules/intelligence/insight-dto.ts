import type { Insight } from "@vorynth/types";

/**
 * Map a raw `ai_insights` row to the shared `Insight` DTO (v1.8.3).
 *
 * Moved out of `intelligence.service.ts` so both IntelligenceService and
 * NewsService (the read-only `GET /articles/:id/insight` lookup) can use it
 * WITHOUT the `news → intelligence → news` module cycle.
 */
export function toInsightDto(row: {
	id: string;
	clusterId: string | null;
	articleId: string | null;
	summary: string;
	significance: string;
	impact: string;
	importanceScore: number;
	importanceTier: string;
	category: string;
	recommendedAction: string;
	generatedLanguage: string;
	originalSummary: string | null;
	originalSignificance: string | null;
	originalImpact: string | null;
	originalRecommendedAction: string | null;
	createdAt: Date;
}): Insight {
	return {
		id: row.id,
		clusterId: row.clusterId,
		articleId: row.articleId,
		summary: row.summary,
		significance: row.significance,
		impact: row.impact,
		importanceScore: row.importanceScore,
		importanceTier: row.importanceTier as Insight["importanceTier"],
		category: row.category as Insight["category"],
		recommendedAction: row.recommendedAction,
		generatedLanguage: row.generatedLanguage,
		originalSummary: row.originalSummary,
		originalSignificance: row.originalSignificance,
		originalImpact: row.originalImpact,
		originalRecommendedAction: row.originalRecommendedAction,
		createdAt: row.createdAt,
	};
}

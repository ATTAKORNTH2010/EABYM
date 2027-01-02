/** Setup Plan Cockpit: checking, saving and deleting master plans */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database, Transaction } from '../db/connect.js';
import {
  customerPlanGrants,
  eaSettings,
  masterPlans,
  masterPlanVersions,
  packageTierPlans,
  personalPlans,
} from '../db/schema.js';
import {
  AVAILABLE_SYMBOLS,
  AVAILABLE_TIMEFRAMES,
  CANDLESTICK_PATTERNS,
  computePlanConfigHash,
  planProblems,
  TRIGGER_CODES,
} from '../src/data/knowledgeLibrary.js';
import { riskGuardOfPlan } from '../src/data/riskGuard.js';
import type { PlanInput } from '../src/types/api.js';
import { changePlans, followGrants, unsyncedNow } from './ea-settings.js';
import { choiceIsGone, optionalText, text } from './http.js';

const between = (min: number, max: number) => z.number().min(min).max(max);
const whole = (min: number, max: number) => z.int().min(min).max(max);

const Indicator = z
  .object({
    id: text(60),
    code: text(60),
    name: text(120),
    description: text(1000),
    category: z.enum(['core', 'addon']),
    enabled: z.boolean(),
    params: z.array(
      z
        .object({
          key: text(60),
          label: text(120),
          value: z.number(),
          min: z.number(),
          max: z.number(),
          step: z.number().positive(),
          unit: z.string().max(20).optional(),
          recommendedRange: z.tuple([z.number(), z.number()]).optional(),
        })
        .refine(({ value, min, max }) => value >= min && value <= max, 'ค่าอยู่นอกช่วงที่ปรับได้')
    ),
  })
  // What the Admin saves is what customers go back to after changing it for themselves
  .transform((indicator) => ({
    ...indicator,
    defaultEnabled: indicator.enabled,
    params: indicator.params.map((param) => ({ ...param, defaultValue: param.value })),
  }));

// Same limits as the controls in the Cockpit. The HASH depends on the order of these keys, so keep
// them in the order of createDefaultCockpitPreset().
const Cockpit = z.object({
  candlestick: z.object({
    patterns: z.array(z.enum(CANDLESTICK_PATTERNS.map((pattern) => pattern.id))),
    confirmBars: whole(0, 2),
    minRangeAtr: between(0.5, 1.5),
    shadowBodyMult: between(1.5, 3),
    shadowRangePct: between(50, 75),
    penetrationPct: between(30, 70),
    gapTolAtr: between(0, 0.2),
    volMult: between(1, 2),
    trendEmaPeriod: whole(10, 50),
    trendMinAtr: between(0.5, 3),
    slBufferAtr: between(0.1, 1),
    minConfidenceScore: whole(1, 5),
  }),
  priceAction: z.object({
    mtfProfile: z.enum(['standard', 'scalping', 'swing']),
    mtfBuyMin: between(0, 100),
    mtfSellMax: between(-100, 0),
    swingStrength: whole(1, 10),
    swingMinAtr: between(0, 3),
    structureEqualAtr: between(0, 0.5),
    bosBufferAtr: between(0, 0.5),
    triggerWindowBars: whole(1, 30),
    srLookback: whole(50, 500),
    zoneWidthAtr: between(0.1, 1),
    minTouches: whole(1, 10),
    nearZoneAtr: between(0, 5),
    pinBarEnabled: z.boolean(),
    pinNoseBars: whole(1, 10),
    engulfingAtZoneEnabled: z.boolean(),
    insideBarEnabled: z.boolean(),
    insideBarStrict: z.boolean(),
    rangeMode: z.boolean(),
  }),
  dayTraderGate: z.object({
    minRewardRisk: between(1, 5),
    slRule: z.enum(['invalidation_atr', 'swing_hl', 'opposite_range', 'atr_multiple']),
    trailingOnlyReduceRisk: z.boolean(),
    rejectMinLotOversize: z.boolean(),
    maxSpreadX: between(1.5, 4),
    minStopSpreadX: between(1.5, 5),
    maxTradesPerDay: whole(1, 20),
    oncePerSession: z.boolean(),
    closedBarOnly: z.boolean(),
    flatBy: z.enum(['none', 'pre_daily_break', 'pre_rollover', 'friday_close']),
  }),
  trigger: z.enum(TRIGGER_CODES).optional(), // planProblems() says it when there is none
});

export const Plan = z
  .object({
    name: text(120),
    subtitle: text(200),
    masterName: text(120),
    masterBadge: text(60),
    version: text(20),
    riskLevel: z.enum(['low', 'medium', 'high']),
    symbols: z.array(z.enum(AVAILABLE_SYMBOLS)).min(1),
    timeframe: z.enum(AVAILABLE_TIMEFRAMES),
    style: text(60),
    monthlyReturnRange: text(40),
    minCapitalUsd: between(0, 1_000_000_000),
    description: text(2000),
    situation: optionalText(2000),
    defaultLot: between(0.01, 1),
    defaultRiskPercent: between(0.5, 5),
    defaultMaxOrders: whole(1, 10),
    indicators: z.array(Indicator).min(1),
    cockpit: Cockpit,
  })
  .superRefine((plan, { addIssue }) => {
    for (const message of planProblems(plan)) addIssue(message);
  }) satisfies z.ZodType<PlanInput>;

/** A page can still show a plan that somebody else has just deleted */
export async function refuseDeleted(tx: Transaction, planIds: string[]): Promise<void> {
  const live = await tx.$count(
    masterPlans,
    and(inArray(masterPlans.id, planIds), isNull(masterPlans.archivedAt))
  );
  if (live < new Set(planIds).size) throw choiceIsGone();
}

/** Adds a version, which every account on this plan without a personal plan moves to */
export function savePlan(
  db: Database,
  adminId: string,
  existingId: string | null,
  { version, ...input }: PlanInput
): Promise<string> {
  return changePlans(db, async (tx) => {
    if (existingId) await refuseDeleted(tx, [existingId]);
    const planId = existingId ?? (await tx.insert(masterPlans).values({}).returning())[0].id;

    const [last] = await tx
      .select({
        revision: masterPlanVersions.revision,
        winRate: masterPlanVersions.winRate,
        maxDrawdown: masterPlanVersions.maxDrawdown,
        profitFactor: masterPlanVersions.profitFactor,
      })
      .from(masterPlanVersions)
      .where(eq(masterPlanVersions.masterPlanId, planId))
      .orderBy(desc(masterPlanVersions.revision))
      .limit(1);
    await tx.insert(masterPlanVersions).values({
      ...last,
      ...input,
      masterPlanId: planId,
      revision: (last?.revision ?? 0) + 1,
      versionLabel: version,
      configHash: computePlanConfigHash({ ...input, version }),
      createdBy: adminId,
    });
    await tx
      .update(eaSettings)
      .set({
        indicators: input.indicators,
        ...riskGuardOfPlan(input),
        hasUnsyncedChanges: unsyncedNow,
      })
      .where(and(eq(eaSettings.masterPlanId, planId), isNull(eaSettings.personalPlanId)));
    return planId;
  });
}

/** The plan and its versions stay: trades and synced configs still refer to them */
export function archivePlan(db: Database, adminId: string, planId: string): Promise<void> {
  return changePlans(db, async (tx) => {
    await refuseDeleted(tx, [planId]);
    await tx
      .update(masterPlans)
      .set({ archivedAt: sql`now()` })
      .where(eq(masterPlans.id, planId));
    await tx.delete(packageTierPlans).where(eq(packageTierPlans.masterPlanId, planId));
    const lost = await tx
      .delete(customerPlanGrants)
      .where(eq(customerPlanGrants.masterPlanId, planId))
      .returning({ customerId: customerPlanGrants.customerId });
    await followGrants(tx, lost.map(({ customerId }) => customerId), adminId);

    const versions = tx
      .select({ id: masterPlanVersions.id })
      .from(masterPlanVersions)
      .where(eq(masterPlanVersions.masterPlanId, planId));
    await tx.delete(personalPlans).where(inArray(personalPlans.baseVersionId, versions));
  });
}

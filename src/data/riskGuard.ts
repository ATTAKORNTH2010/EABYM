import type { MasterPlan, RiskGuardConfig } from '../types/trading';

/** Where every plan starts. What the plan sets itself takes over in riskGuardOfPlan(). */
export const DEFAULT_RISK_GUARD: RiskGuardConfig = {
  lotMode: 'auto_risk',
  fixedLot: 0.1,
  riskPercentPerTrade: 1.5,
  maxDailyLossPercent: 4.5,
  maxDrawdownStopPercent: 10.0,
  maxOpenOrders: 4,
  maxTradesPerDay: 6,
  minRewardRisk: 1.5,
  maxSpreadX: 2.5,
  sessionFilter: 'london_ny',
  newsFilterMinutes: 30,
  flatBy: 'pre_rollover',
};

/** The Risk Guard values an account gets together with a plan */
export function riskGuardOfPlan(
  plan: Pick<MasterPlan, 'defaultLot' | 'defaultRiskPercent' | 'defaultMaxOrders' | 'cockpit'>
): RiskGuardConfig {
  const gate = plan.cockpit?.dayTraderGate;
  return {
    ...DEFAULT_RISK_GUARD,
    fixedLot: plan.defaultLot,
    riskPercentPerTrade: plan.defaultRiskPercent,
    maxOpenOrders: plan.defaultMaxOrders,
    ...(gate && {
      maxTradesPerDay: gate.maxTradesPerDay,
      minRewardRisk: gate.minRewardRisk,
      maxSpreadX: gate.maxSpreadX,
      flatBy: gate.flatBy,
    }),
  };
}

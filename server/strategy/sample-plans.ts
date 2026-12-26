/** Made-up plans for the tests */
import {
  createDefaultCockpitPreset,
  instantiateIndicatorFromTemplate,
  templateOf,
} from '../../src/data/knowledgeLibrary.js';
import type { PlanCockpitPreset, TriggerCode } from '../../src/types/trading.js';
import type { Strategy } from './signal.js';

export type Rules = Partial<
  PlanCockpitPreset['candlestick'] &
    PlanCockpitPreset['priceAction'] &
    PlanCockpitPreset['dayTraderGate']
>;

/** The first indicator is the trigger. `values` change the rules and the indicators by name. */
export function planOf(codes: string[], values: Rules & Record<string, unknown> = {}, timeframe = 'H1') {
  const trigger = codes[0] as TriggerCode;
  const slRule = trigger === 'ORB' ? 'opposite_range' : 'swing_hl';
  const cockpit = createDefaultCockpitPreset({ trigger, slRule });
  for (const rules of [cockpit.candlestick, cockpit.priceAction, cockpit.dayTraderGate]) {
    for (const key of Object.keys(rules)) if (key in values) Object.assign(rules, { [key]: values[key] });
  }
  const indicators = codes.map((code) => {
    const indicator = instantiateIndicatorFromTemplate(templateOf(code)!);
    for (const param of indicator.params) param.value = Number(values[param.key] ?? param.value);
    return indicator;
  });
  return { timeframe, indicators, cockpit } as Strategy;
}

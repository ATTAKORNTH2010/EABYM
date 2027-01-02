import type { PlanInput } from '../types/api';
import type {
  FlatByRule,
  IndicatorConfig,
  MasterPlan,
  MtfProfile,
  PlanCockpitPreset,
  SlRule,
  TriggerCode,
} from '../types/trading';

export const AVAILABLE_SYMBOLS = [
  'XAUUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'GBPJPY',
  'US30',
] as const;

export const AVAILABLE_TIMEFRAMES = ['M5', 'M15', 'H1', 'H4'] as const;

export const STRATEGY_STYLES = [
  'Price Action + Candlestick',
  'Momentum Scalping',
  'Swing Trend Following',
  'Opening-Range Breakout (ORB)',
  'Mean Reversion',
  'Mean Reversion Grid',
  'Range Box Trading',
] as const;

export interface CandlestickPatternMeta {
  id: string;
  name: string;
  thaiName: string;
  bars: 1 | 2 | 3;
  bias: 'bullish' | 'bearish' | 'neutral';
  rating: string;
}

/** From ./Basic-Trade/KnowledgeBase.md Part A (A4–A6) */
export const CANDLESTICK_PATTERNS: CandlestickPatternMeta[] = [
  { id: 'hammer', name: 'Hammer', thaiName: 'ค้อน', bars: 1, bias: 'bullish', rating: 'Buy' },
  {
    id: 'inverted_hammer',
    name: 'Inverted Hammer',
    thaiName: 'ค้อนกลับหัว',
    bars: 1,
    bias: 'bullish',
    rating: 'Buy',
  },
  {
    id: 'shooting_star',
    name: 'Shooting Star',
    thaiName: 'ดาวตก',
    bars: 1,
    bias: 'bearish',
    rating: 'Sell',
  },
  {
    id: 'hanging_man',
    name: 'Hanging Man',
    thaiName: 'ชายแขวนคอ',
    bars: 1,
    bias: 'bearish',
    rating: 'Sell',
  },
  { id: 'doji', name: 'Doji', thaiName: 'โดจิ', bars: 1, bias: 'neutral', rating: 'Confirm' },
  {
    id: 'bullish_engulfing',
    name: 'Bullish Engulfing',
    thaiName: 'กลืนขาขึ้น',
    bars: 2,
    bias: 'bullish',
    rating: 'Strong Buy',
  },
  {
    id: 'bearish_engulfing',
    name: 'Bearish Engulfing',
    thaiName: 'กลืนขาลง',
    bars: 2,
    bias: 'bearish',
    rating: 'Strong Sell',
  },
  {
    id: 'piercing_line',
    name: 'Piercing Line',
    thaiName: 'เส้นเจาะทะลุ',
    bars: 2,
    bias: 'bullish',
    rating: 'Buy',
  },
  {
    id: 'dark_cloud',
    name: 'Dark Cloud Cover',
    thaiName: 'เมฆดำปกคลุม',
    bars: 2,
    bias: 'bearish',
    rating: 'Sell',
  },
  { id: 'harami', name: 'Harami', thaiName: 'ฮารามิ', bars: 2, bias: 'neutral', rating: 'Weak' },
  {
    id: 'morning_star',
    name: 'Morning Star',
    thaiName: 'ดาวรุ่ง',
    bars: 3,
    bias: 'bullish',
    rating: 'Strong Buy',
  },
  {
    id: 'evening_star',
    name: 'Evening Star',
    thaiName: 'ดาวยามเย็น',
    bars: 3,
    bias: 'bearish',
    rating: 'Strong Sell',
  },
  {
    id: 'three_white_soldiers',
    name: 'Three White Soldiers',
    thaiName: 'ทหารขาว 3 นาย',
    bars: 3,
    bias: 'bullish',
    rating: 'Strong Buy',
  },
  {
    id: 'three_black_crows',
    name: 'Three Black Crows',
    thaiName: 'อีกาดำ 3 ตัว',
    bars: 3,
    bias: 'bearish',
    rating: 'Strong Sell',
  },
];

/** Exact MTF weights from ./Basic-Trade/KnowledgeBase.md B8 (Post P2) */
export const MTF_PROFILES: Record<
  MtfProfile,
  {
    label: string;
    shortLabel: string;
    description: string;
    weights: { tf: string; weight: number }[];
  }
> = {
  standard: {
    label: 'ชุดมาตรฐาน (Standard)',
    shortLabel: 'STANDARD',
    description: 'D1+W1+MN รวม 65% คุมทิศหลัก · H4 หาโซน · H1 ยืนยัน · M15 เข้าออเดอร์',
    weights: [
      { tf: 'MN', weight: 20 },
      { tf: 'W1', weight: 20 },
      { tf: 'D1', weight: 25 },
      { tf: 'H4', weight: 15 },
      { tf: 'H1', weight: 10 },
      { tf: 'M15', weight: 7 },
      { tf: 'M5', weight: 3 },
    ],
  },
  scalping: {
    label: 'ชุด Scalping (เน้น M5/M15)',
    shortLabel: 'SCALPING',
    description: 'D1 + H4 รวม 55% คุมทิศ · H1 ยืนยัน · M15/M5 จับจังหวะเข้าเร็ว',
    weights: [
      { tf: 'D1', weight: 30 },
      { tf: 'H4', weight: 25 },
      { tf: 'H1', weight: 20 },
      { tf: 'M15', weight: 15 },
      { tf: 'M5', weight: 10 },
    ],
  },
  swing: {
    label: 'ชุด Swing (ถือระยะกลาง)',
    shortLabel: 'SWING',
    description: 'MN+W1+D1 รวม 80% คุมเทรนด์ใหญ่ · H4 โซน · H1 จังหวะเข้า',
    weights: [
      { tf: 'MN', weight: 25 },
      { tf: 'W1', weight: 30 },
      { tf: 'D1', weight: 25 },
      { tf: 'H4', weight: 15 },
      { tf: 'H1', weight: 5 },
    ],
  },
};

/** `triggers` are the only ones the rule works with: the others have no such price to put the SL at */
export const SL_RULE_OPTIONS: {
  id: SlRule;
  label: string;
  detail: string;
  triggers?: TriggerCode[];
}[] = [
  {
    id: 'invalidation_atr',
    label: 'Invalidation + ATR Buffer',
    detail: 'วาง SL เลยจุดทำลายรูปแบบแท่งเทียน + slBufferAtr × ATR',
    triggers: ['CANDLE', 'SR_ZONE'],
  },
  {
    id: 'swing_hl',
    label: 'Swing High / Low + Buffer',
    detail:
      'วาง SL เลยจุดต่ำสุดขาย่อ / สูงสุดขาดีดล่าสุดตาม Market Structure + slBufferAtr × ATR',
  },
  {
    id: 'opposite_range',
    label: 'Opposite Range',
    detail: 'วาง SL ที่ฝั่งตรงข้ามของกรอบ Opening Range',
    triggers: ['ORB'],
  },
  {
    id: 'atr_multiple',
    label: 'ATR Dynamic Multiple',
    detail: 'วาง SL ห่างจากราคาปิดของแท่งสัญญาณ ATR × Multiplier ของ ATR ใน BAY 04',
  },
];

export const FLAT_BY_OPTIONS: { id: FlatByRule; label: string; timeTag: string }[] = [
  { id: 'none', label: 'ไม่บังคับปิดรายวัน (ถือข้ามคืนได้)', timeTag: 'HOLD' },
  { id: 'pre_daily_break', label: 'ปิดก่อนพักตลาดรายวัน (22:45 Server)', timeTag: '22:45' },
  { id: 'pre_rollover', label: 'ปิดก่อน Rollover Swap (23:30 Server)', timeTag: '23:30' },
  { id: 'friday_close', label: 'ปิดทุกออเดอร์ก่อนปิดตลาดวันศุกร์', timeTag: 'FRI 22:00' },
];

export interface KnowledgeIndicatorTemplate {
  id: string;
  code: string;
  name: string;
  source: 'Basic-Trade' | 'Day-Trader' | 'Classic';
  description: string;
  defaultCategory: 'core' | 'addon';
  /** When it opens a BUY, as the trigger of a plan. A SELL is the same upside down. */
  opens?: string;
  /** What lets a BUY of another trigger pass */
  passes?: string;
  /** Where the Cockpit sets it, if not on the indicator itself */
  setIn?: 'BAY 02' | 'BAY 03';
  params: IndicatorConfig['params'];
}

/** The indicators that can open an order */
export const TRIGGER_CODES = [
  'CANDLE',
  'PA_MTF',
  'SR_ZONE',
  'ORB',
  'EMA',
  'MACD',
  'RSI',
  'STOCH',
  'BB',
] as const satisfies TriggerCode[];

/** Master Indicator Library combining ./Basic-Trade, ./day-trader-skill, and Classic indicators */
export const KNOWLEDGE_INDICATOR_LIBRARY: KnowledgeIndicatorTemplate[] = [
  {
    id: 'ind-candle',
    code: 'CANDLE',
    name: 'Candlestick Pattern Filter (KB Part A)',
    source: 'Basic-Trade',
    description:
      'สแกนแท่งปิด (shift 1) ตรวจรูปแบบ 3→2→1 แท่ง พร้อมตัวกรองขนาด ATR, Tick Volume และแท่งยืนยัน',
    defaultCategory: 'core',
    opens: 'เกิดรูปแบบขาขึ้นที่เลือกไว้ มีแท่งยืนยัน และคะแนนถึงเกณฑ์',
    setIn: 'BAY 02',
    params: [],
  },
  {
    id: 'ind-pa-mtf',
    code: 'PA_MTF',
    name: 'Price Action Structure & MTF Score (KB Part B)',
    source: 'Basic-Trade',
    description:
      'อ่านโครงสร้าง HH/HL/LH/LL, คำนวณคะแนนทิศหลาย TF และยืนยัน BOS พร้อมเตือน CHoCH สวนทาง',
    defaultCategory: 'core',
    opens: 'แท่งปิดทะลุยอดล่าสุดในขาขึ้น (BOS) และคะแนนหลาย TF ถึงเกณฑ์',
    passes: 'คะแนนหลาย TF ถึงเกณฑ์ และขาขึ้นยังไม่เสียโครงสร้าง (CHoCH)',
    setIn: 'BAY 03',
    params: [],
  },
  {
    id: 'ind-sr-zone',
    code: 'SR_ZONE',
    name: 'S/R Zone & Pin Bar Filter (KB B3–B4)',
    source: 'Basic-Trade',
    description: 'หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน',
    defaultCategory: 'addon',
    opens: 'เกิด Pin Bar, Engulfing หรือ Inside Bar ที่เปิดไว้ ตรงแนวรับ',
    passes: 'ราคาอยู่ใกล้แนวรับ',
    setIn: 'BAY 03',
    params: [],
  },
  {
    id: 'ind-orb',
    code: 'ORB',
    name: 'Opening-Range Breakout Gate (Day-Trader)',
    source: 'Day-Trader',
    description:
      'กำหนดกรอบ Opening Range ช่วงเปิดตลาด London/NY เข้าเมื่อแท่งแรกปิดทะลุกรอบ (1 ครั้ง/session)',
    defaultCategory: 'addon',
    opens: 'แท่งแรกที่ปิดเหนือกรอบช่วงเปิดตลาด London หรือ New York (ใช้กับ M5 และ M15)',
    params: [
      {
        key: 'orbMinutes',
        label: 'ระยะกรอบเปิดตลาด (นาที)',
        value: 15,
        defaultValue: 15,
        min: 5,
        max: 60,
        step: 5,
        unit: 'm',
        recommendedRange: [15, 30],
      },
    ],
  },
  {
    id: 'ind-ema',
    code: 'EMA',
    name: 'EMA Crossover / Trend Filter',
    source: 'Classic',
    description: 'เส้นค่าเฉลี่ยเคลื่อนที่สำหรับยืนยันทิศทางเทรนด์หลักและจุดเข้าออเดอร์',
    defaultCategory: 'core',
    opens: 'เส้นเร็วตัดขึ้นเหนือเส้นช้า',
    passes: 'เส้นเร็วอยู่เหนือเส้นช้า',
    params: [
      {
        key: 'fastPeriod',
        label: 'Fast EMA Period',
        value: 9,
        defaultValue: 9,
        min: 3,
        max: 50,
        step: 1,
        recommendedRange: [7, 20],
      },
      {
        key: 'slowPeriod',
        label: 'Slow EMA Period',
        value: 21,
        defaultValue: 21,
        min: 15,
        max: 200,
        step: 1,
        recommendedRange: [20, 50],
      },
    ],
  },
  {
    id: 'ind-rsi',
    code: 'RSI',
    name: 'RSI Momentum Filter',
    source: 'Classic',
    description: 'กรองภาวะ Overbought / Oversold เพื่อลดโอกาสเข้าออเดอร์ปลายเทรนด์',
    defaultCategory: 'core',
    opens: 'RSI กลับขึ้นเหนือ Oversold',
    passes: 'RSI ยังต่ำกว่า Overbought',
    params: [
      {
        key: 'period',
        label: 'RSI Period',
        value: 14,
        defaultValue: 14,
        min: 5,
        max: 28,
        step: 1,
        recommendedRange: [10, 16],
      },
      {
        key: 'overbought',
        label: 'Overbought Level',
        value: 70,
        defaultValue: 70,
        min: 60,
        max: 85,
        step: 1,
        recommendedRange: [68, 75],
      },
      {
        key: 'oversold',
        label: 'Oversold Level',
        value: 30,
        defaultValue: 30,
        min: 15,
        max: 40,
        step: 1,
        recommendedRange: [25, 32],
      },
    ],
  },
  {
    id: 'ind-atr',
    code: 'ATR',
    name: 'ATR Dynamic SL',
    source: 'Classic',
    description: 'วัดความผันผวนจริงเพื่อใช้คิดระยะ Stop Loss ไม่บอกทิศ',
    defaultCategory: 'core',
    params: [
      {
        key: 'period',
        label: 'ATR Period',
        value: 14,
        defaultValue: 14,
        min: 7,
        max: 28,
        step: 1,
        recommendedRange: [12, 18],
      },
      {
        key: 'multiplier',
        label: 'SL Multiplier',
        value: 1.8,
        defaultValue: 1.8,
        min: 1.0,
        max: 3.5,
        step: 0.1,
        unit: 'x',
        recommendedRange: [1.5, 2.2],
      },
    ],
  },
  {
    id: 'ind-adx',
    code: 'ADX',
    name: 'ADX Trend Strength Filter',
    source: 'Classic',
    description: 'หลีกเลี่ยงการเปิดออเดอร์ช่วงตลาด Sideway ที่ไม่มีแรงเทรนด์',
    defaultCategory: 'addon',
    passes: 'ADX ถึงขั้นต่ำ (เกณฑ์เดียวกันทั้ง BUY และ SELL)',
    params: [
      {
        key: 'period',
        label: 'ADX Period',
        value: 14,
        defaultValue: 14,
        min: 7,
        max: 28,
        step: 1,
      },
      {
        key: 'minThreshold',
        label: 'ขั้นต่ำความแรงเทรนด์ (Min ADX)',
        value: 22,
        defaultValue: 22,
        min: 12,
        max: 40,
        step: 1,
        recommendedRange: [20, 28],
      },
    ],
  },
  {
    // Apart from ADX: one more setting there would make planProblems() refuse the plans that have it
    id: 'ind-adx-max',
    code: 'ADX_MAX',
    name: 'ADX Sideway Filter',
    source: 'Classic',
    description: 'หลีกเลี่ยงการเปิดออเดอร์ในกรอบเมื่อตลาดเริ่มมีเทรนด์',
    defaultCategory: 'addon',
    passes: 'ADX ไม่เกินขั้นสูงสุด (เกณฑ์เดียวกันทั้ง BUY และ SELL)',
    params: [
      {
        key: 'period',
        label: 'ADX Period',
        value: 14,
        defaultValue: 14,
        min: 7,
        max: 28,
        step: 1,
      },
      {
        key: 'maxThreshold',
        label: 'ขั้นสูงสุดความแรงเทรนด์ (Max ADX)',
        value: 25,
        defaultValue: 25,
        min: 12,
        max: 40,
        step: 1,
        recommendedRange: [20, 28],
      },
    ],
  },
  {
    id: 'ind-bb',
    code: 'BB',
    name: 'Bollinger Bands Volatility',
    source: 'Classic',
    description: 'ระบุกรอบความผันผวนบีบตัวหรือจุดกลับตัวบริเวณขอบกรอบ',
    defaultCategory: 'addon',
    opens: 'ราคาปิดกลับเข้ากรอบจากใต้ขอบล่าง',
    passes: 'ราคาปิดไม่เกินขอบบน',
    params: [
      {
        key: 'period',
        label: 'BB Period',
        value: 20,
        defaultValue: 20,
        min: 10,
        max: 50,
        step: 1,
      },
      {
        key: 'stdDev',
        label: 'Std Deviation',
        value: 2.0,
        defaultValue: 2.0,
        min: 1.5,
        max: 3.2,
        step: 0.1,
        unit: 'σ',
      },
    ],
  },
  {
    id: 'ind-macd',
    code: 'MACD',
    name: 'MACD Trend Confirmation',
    source: 'Classic',
    description: 'ยืนยันทิศทางโมเมนตัมด้วยเส้น Signal และ Histogram ฝั่งเดียวกับสัญญาณหลัก',
    defaultCategory: 'addon',
    opens: 'เส้น MACD ตัดขึ้นเหนือ Signal',
    passes: 'เส้น MACD อยู่เหนือ Signal',
    params: [
      { key: 'fast', label: 'Fast EMA', value: 12, defaultValue: 12, min: 6, max: 20, step: 1 },
      { key: 'slow', label: 'Slow EMA', value: 26, defaultValue: 26, min: 18, max: 40, step: 1 },
      { key: 'signal', label: 'Signal Line', value: 9, defaultValue: 9, min: 5, max: 15, step: 1 },
    ],
  },
  {
    id: 'ind-stoch',
    code: 'STOCH',
    name: 'Stochastic Reversal Cross',
    source: 'Classic',
    description: 'รอเส้น %K ตัด %D เพื่อยืนยันจุดกลับตัวระยะสั้น',
    defaultCategory: 'addon',
    opens: '%K ตัดขึ้นเหนือ %D โดยยังต่ำกว่า 20',
    passes: '%K อยู่เหนือ %D',
    params: [
      { key: 'kPeriod', label: '%K Period', value: 14, defaultValue: 14, min: 5, max: 21, step: 1 },
      { key: 'dPeriod', label: '%D Period', value: 3, defaultValue: 3, min: 2, max: 9, step: 1 },
    ],
  },
];

export const templateOf = (code: string) =>
  KNOWLEDGE_INDICATOR_LIBRARY.find((template) => template.code === code);

/** CANDLE and ORB: a signal on one bar, which leaves nothing to check while another one opens orders */
export function isTriggerOnly(code: string): boolean {
  const template = templateOf(code);
  return Boolean(template?.opens && !template.passes);
}

export function createDefaultCockpitPreset(
  overrides?: Partial<{
    mtfProfile: MtfProfile;
    rangeMode: boolean;
    minRewardRisk: number;
    slRule: SlRule;
    flatBy: FlatByRule;
    patterns: string[];
    trigger: TriggerCode;
  }>
): PlanCockpitPreset {
  return {
    candlestick: {
      patterns: overrides?.patterns ?? [
        'hammer',
        'shooting_star',
        'bullish_engulfing',
        'bearish_engulfing',
        'morning_star',
        'evening_star',
      ],
      confirmBars: 1,
      minRangeAtr: 0.8,
      shadowBodyMult: 2.0,
      shadowRangePct: 60,
      penetrationPct: 50,
      gapTolAtr: 0.05,
      volMult: 1.2,
      trendEmaPeriod: 20,
      trendMinAtr: 1.0,
      slBufferAtr: 0.3,
      minConfidenceScore: 3,
    },
    priceAction: {
      mtfProfile: overrides?.mtfProfile ?? 'standard',
      mtfBuyMin: 40,
      mtfSellMax: -40,
      swingStrength: 2,
      swingMinAtr: 1.0,
      structureEqualAtr: 0.1,
      bosBufferAtr: 0.1,
      triggerWindowBars: 8,
      srLookback: 200,
      zoneWidthAtr: 0.5,
      minTouches: 2,
      nearZoneAtr: 0.5,
      pinBarEnabled: true,
      pinNoseBars: 2,
      engulfingAtZoneEnabled: true,
      insideBarEnabled: false,
      insideBarStrict: false,
      rangeMode: overrides?.rangeMode ?? false,
    },
    dayTraderGate: {
      minRewardRisk: overrides?.minRewardRisk ?? 1.5,
      slRule: overrides?.slRule ?? 'invalidation_atr',
      trailingOnlyReduceRisk: true,
      rejectMinLotOversize: true,
      maxSpreadX: 2.5,
      minStopSpreadX: 2.0,
      maxTradesPerDay: 6,
      oncePerSession: true,
      closedBarOnly: true,
      flatBy: overrides?.flatBy ?? 'pre_rollover',
    },
    trigger: overrides?.trigger ?? 'CANDLE',
  };
}

export function instantiateIndicatorFromTemplate(
  tpl: KnowledgeIndicatorTemplate,
  category?: 'core' | 'addon',
  enabled = true
): IndicatorConfig {
  return {
    id: tpl.id,
    code: tpl.code,
    name: tpl.name,
    description: tpl.description,
    category: category ?? tpl.defaultCategory,
    enabled,
    defaultEnabled: enabled,
    params: tpl.params.map((p) => ({ ...p })),
  };
}

/**
 * Why a plan cannot open orders, in the order an Admin would fix it. The Cockpit and the API refuse
 * to save a plan with any of these. An account checks again before it starts, because a customer can
 * switch indicators off, and because plans from before the trigger do not have one.
 */
export function planProblems({
  timeframe,
  indicators,
  cockpit,
}: Pick<PlanInput, 'timeframe' | 'indicators' | 'cockpit'>): string[] {
  const { trigger, candlestick, priceAction, dayTraderGate } = cockpit;
  const on = new Map(indicators.filter(({ enabled }) => enabled).map((ind) => [ind.code, ind]));
  const valueOf = (code: string, key: string) =>
    on.get(code)?.params.find((param) => param.key === key)?.value ?? NaN;
  const problems: string[] = [];

  if (!trigger) {
    problems.push('ยังไม่ได้เลือกตัวจับจังหวะ (BAY 04)');
  } else if (!on.has(trigger)) {
    problems.push(`ตัวจับจังหวะ ${trigger} ปิดอยู่หรือไม่ได้อยู่ใน Plan (BAY 04)`);
  }

  for (const { code, params } of on.values()) {
    const template = templateOf(code);
    const missing = template?.params.find(({ key }) => !params.some((param) => param.key === key));
    if (!template) {
      problems.push(`ระบบยังคำนวณ ${code} ไม่ได้ ให้ปิดหรือถอดออก (BAY 04)`);
    } else if (missing) {
      problems.push(`${code} ไม่มีค่า ${missing.label} ให้ถอดออกแล้วเพิ่มใหม่ (BAY 04)`);
    } else if (trigger && code !== trigger && isTriggerOnly(code)) {
      problems.push(`${code} ใช้เป็นตัวกรองไม่ได้ ให้ปิดไว้หรือเลือกเป็นตัวจับจังหวะ (BAY 04)`);
    }
  }
  if (valueOf('EMA', 'fastPeriod') >= valueOf('EMA', 'slowPeriod')) {
    problems.push('EMA: เส้นเร็วต้องใช้จำนวนแท่งน้อยกว่าเส้นช้า (BAY 04)');
  }
  if (valueOf('MACD', 'fast') >= valueOf('MACD', 'slow')) {
    problems.push('MACD: Fast EMA ต้องใช้จำนวนแท่งน้อยกว่า Slow EMA (BAY 04)');
  }
  if (
    valueOf('ADX', 'period') === valueOf('ADX_MAX', 'period') &&
    valueOf('ADX', 'minThreshold') > valueOf('ADX_MAX', 'maxThreshold')
  ) {
    problems.push('ADX: ขั้นต่ำสูงกว่าขั้นสูงสุดของ ADX_MAX จึงไม่มีวันผ่านทั้งคู่ (BAY 04)');
  }

  if (trigger === 'CANDLE' && candlestick.patterns.length === 0) {
    problems.push('CANDLE: ยังไม่ได้เลือกรูปแบบแท่งเทียน (BAY 02)');
  }
  const { pinBarEnabled, engulfingAtZoneEnabled, insideBarEnabled } = priceAction;
  if (trigger === 'SR_ZONE' && !pinBarEnabled && !engulfingAtZoneEnabled && !insideBarEnabled) {
    problems.push('SR_ZONE: ให้เปิด Pin Bar, Engulfing หรือ Inside Bar อย่างน้อยหนึ่งแบบ (BAY 03)');
  }
  if (trigger === 'ORB') {
    if (timeframe !== 'M5' && timeframe !== 'M15') {
      problems.push('ORB ใช้ได้กับ M5 และ M15 เท่านั้น (BAY 01)');
    } else if (timeframe === 'M15' && valueOf('ORB', 'orbMinutes') % 15 > 0) {
      problems.push('ORB: กรอบเปิดตลาดต้องหารด้วย 15 นาทีลงตัวเมื่อใช้ M15 (BAY 04)');
    }
  }

  const slRule = SL_RULE_OPTIONS.find(({ id }) => id === dayTraderGate.slRule)!;
  if (trigger && slRule.triggers && !slRule.triggers.includes(trigger)) {
    problems.push(`กฎ SL แบบ ${slRule.label} ใช้กับตัวจับจังหวะ ${trigger} ไม่ได้ (BAY 05)`);
  }
  if (slRule.id === 'atr_multiple' && !on.has('ATR')) {
    problems.push(`กฎ SL แบบ ${slRule.label} ต้องเปิด ATR (BAY 04)`);
  }
  return problems;
}

/**
 * Deterministic lightweight config fingerprint hash (from day-trader-skill §5.2 #14).
 * Covers the plan, indicator values and Risk Guard as set right now, saved or not.
 * Symbols, patterns and indicators are sorted first: the order they were switched on in does not
 * change the plan, so it must not change the hash.
 */
export function computePlanConfigHash(plan: Partial<MasterPlan>): string {
  const raw = JSON.stringify({
    n: plan.name,
    v: plan.version,
    s: plan.symbols && [...plan.symbols].sort(),
    tf: plan.timeframe,
    i: plan.indicators
      ?.map((x) => JSON.stringify([x.id, x.category, x.enabled, x.params.map((p) => p.value)]))
      .sort(),
    c: plan.cockpit && {
      ...plan.cockpit,
      candlestick: {
        ...plan.cockpit.candlestick,
        patterns: [...plan.cockpit.candlestick.patterns].sort(),
      },
    },
    r: [plan.defaultRiskPercent, plan.defaultLot, plan.defaultMaxOrders],
  });
  let hash = 2166136261;
  for (let idx = 0; idx < raw.length; idx += 1) {
    hash ^= raw.charCodeAt(idx);
    hash = Math.imul(hash, 16777619);
  }
  return `CFG-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
}

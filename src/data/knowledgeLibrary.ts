import type {
  FlatByRule,
  IndicatorConfig,
  MasterPlan,
  MtfProfile,
  PlanCockpitPreset,
  SlRule,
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

export const SL_RULE_OPTIONS: { id: SlRule; label: string; detail: string }[] = [
  {
    id: 'invalidation_atr',
    label: 'Invalidation + ATR Buffer',
    detail: 'วาง SL เลยจุดทำลายรูปแบบแท่งเทียน + slBufferAtr × ATR',
  },
  {
    id: 'swing_hl',
    label: 'Swing High / Low + Buffer',
    detail: 'วาง SL เลยจุดต่ำสุดขาย่อ / สูงสุดขาดีดล่าสุดตาม Market Structure',
  },
  {
    id: 'opposite_range',
    label: 'Opposite Range / Mid ORB',
    detail: 'วาง SL ที่กึ่งกลางหรือฝั่งตรงข้ามของกรอบ Opening Range / Box',
  },
  {
    id: 'atr_multiple',
    label: 'ATR Dynamic Multiple',
    detail: 'คำนวณระยะ SL อัตโนมัติตามค่า ATR × Multiplier',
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
  params: IndicatorConfig['params'];
}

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
    params: [
      {
        key: 'confirmBars',
        label: 'แท่งรอยืนยัน (confirmBars)',
        value: 1,
        defaultValue: 1,
        min: 0,
        max: 2,
        step: 1,
        recommendedRange: [1, 1],
      },
      {
        key: 'minRangeAtr',
        label: 'ขนาดแท่งขั้นต่ำ (× ATR)',
        value: 0.8,
        defaultValue: 0.8,
        min: 0.5,
        max: 1.5,
        step: 0.1,
        unit: 'x',
        recommendedRange: [0.7, 1.0],
      },
      {
        key: 'volMult',
        label: 'Tick Volume (× Avg20)',
        value: 1.2,
        defaultValue: 1.2,
        min: 1.0,
        max: 2.0,
        step: 0.1,
        unit: 'x',
        recommendedRange: [1.1, 1.5],
      },
      {
        key: 'slBufferAtr',
        label: 'SL Buffer (× ATR)',
        value: 0.3,
        defaultValue: 0.3,
        min: 0.1,
        max: 1.0,
        step: 0.1,
        unit: 'x',
        recommendedRange: [0.2, 0.5],
      },
    ],
  },
  {
    id: 'ind-pa-mtf',
    code: 'PA_MTF',
    name: 'Price Action Structure & MTF Score (KB Part B)',
    source: 'Basic-Trade',
    description:
      'อ่านโครงสร้าง HH/HL/LH/LL, คำนวณคะแนนทิศหลาย TF และยืนยัน BOS พร้อมเตือน CHoCH สวนทาง',
    defaultCategory: 'core',
    params: [
      {
        key: 'swingStrength',
        label: 'Swing Fractal (k แท่ง)',
        value: 2,
        defaultValue: 2,
        min: 1,
        max: 10,
        step: 1,
        recommendedRange: [2, 4],
      },
      {
        key: 'mtfBuyMin',
        label: 'เกณฑ์คะแนน MTF ขั้นต่ำ',
        value: 40,
        defaultValue: 40,
        min: 20,
        max: 80,
        step: 5,
        recommendedRange: [40, 60],
      },
      {
        key: 'bosBufferAtr',
        label: 'BOS/CHoCH Buffer (× ATR)',
        value: 0.1,
        defaultValue: 0.1,
        min: 0,
        max: 0.5,
        step: 0.05,
        unit: 'x',
        recommendedRange: [0.05, 0.2],
      },
      {
        key: 'triggerWindowBars',
        label: 'หน้าต่างรอ BOS (แท่ง)',
        value: 8,
        defaultValue: 8,
        min: 1,
        max: 30,
        step: 1,
        recommendedRange: [5, 12],
      },
    ],
  },
  {
    id: 'ind-sr-zone',
    code: 'SR_ZONE',
    name: 'S/R Zone & Pin Bar Filter (KB B3–B4)',
    source: 'Basic-Trade',
    description: 'หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน',
    defaultCategory: 'addon',
    params: [
      {
        key: 'srLookback',
        label: 'แท่งย้อนหลังหาโซน (Lookback)',
        value: 200,
        defaultValue: 200,
        min: 50,
        max: 500,
        step: 10,
        recommendedRange: [150, 300],
      },
      {
        key: 'zoneWidthAtr',
        label: 'ความกว้างโซน (× ATR)',
        value: 0.5,
        defaultValue: 0.5,
        min: 0.1,
        max: 1.0,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'minTouches',
        label: 'จุดสัมผัสขั้นต่ำในโซน',
        value: 2,
        defaultValue: 2,
        min: 2,
        max: 5,
        step: 1,
      },
      {
        key: 'nearZoneAtr',
        label: 'ระยะถือว่าถึงโซน (× ATR)',
        value: 0.5,
        defaultValue: 0.5,
        min: 0.1,
        max: 1.0,
        step: 0.1,
        unit: 'x',
      },
    ],
  },
  {
    id: 'ind-orb',
    code: 'ORB',
    name: 'Opening-Range Breakout Gate (Day-Trader)',
    source: 'Day-Trader',
    description:
      'กำหนดกรอบ Opening Range ช่วงเปิดตลาด London/NY เข้าเมื่อแท่งแรกปิดทะลุกรอบ (1 ครั้ง/session)',
    defaultCategory: 'addon',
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
      {
        key: 'minRewardRisk',
        label: 'R:R ขั้นต่ำ (Exit Planner)',
        value: 2.0,
        defaultValue: 2.0,
        min: 1.0,
        max: 5.0,
        step: 0.5,
        unit: 'R',
        recommendedRange: [1.5, 3.0],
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
    name: 'ATR Dynamic SL / Trailing',
    source: 'Classic',
    description: 'ปรับระยะ Stop Loss และ Trailing Stop ตามความผันผวนจริง (ขยับเฉพาะทางลดความเสี่ยง)',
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
    id: 'ind-bb',
    code: 'BB',
    name: 'Bollinger Bands Volatility',
    source: 'Classic',
    description: 'ระบุกรอบความผันผวนบีบตัวหรือจุดกลับตัวบริเวณขอบกรอบ',
    defaultCategory: 'addon',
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
    params: [
      { key: 'kPeriod', label: '%K Period', value: 14, defaultValue: 14, min: 5, max: 21, step: 1 },
      { key: 'dPeriod', label: '%D Period', value: 3, defaultValue: 3, min: 2, max: 9, step: 1 },
    ],
  },
];

export function createDefaultCockpitPreset(
  overrides?: Partial<{
    mtfProfile: MtfProfile;
    rangeMode: boolean;
    minRewardRisk: number;
    slRule: SlRule;
    flatBy: FlatByRule;
    patterns: string[];
  }>
): PlanCockpitPreset {
  return {
    candlestick: {
      enabled: true,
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
      enabled: true,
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

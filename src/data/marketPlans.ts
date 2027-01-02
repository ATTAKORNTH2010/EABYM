/**
 * Ten master plans, each for a market of its own. Written out from here,
 * db/migrations/0013_market_plans.sql puts them into every database once. From then on they belong
 * to the Admin, who changes them in the Cockpit: a change here reaches no database.
 * docs/strategy.md explains the numbers.
 */
import type { PlanInput } from '../types/api';
import type { PriceActionRuleConfig, SlRule, TriggerCode } from '../types/trading';
import {
  createDefaultCockpitPreset,
  instantiateIndicatorFromTemplate,
  templateOf,
} from './knowledgeLibrary';

interface MarketPlan
  extends Pick<
    PlanInput,
    'name' | 'subtitle' | 'style' | 'riskLevel' | 'symbols' | 'timeframe' | 'minCapitalUsd'
  > {
  /** What it does, when it opens an order and where the stop loss goes */
  idea: string;
  entry: string;
  stop: string;
  /** Gold moves so far that it takes more than minCapitalUsd */
  goldCapital?: string;
  /** The market it is for, how that looks on a chart, and when to leave it alone */
  useWhen: string;
  onChart: string;
  market: string;
  avoidWhen: string;
  /** By code, the trigger first. Only the settings that are not those of the library. */
  indicators: Record<string, Record<string, number>>;
  slRule: SlRule;
  minRewardRisk: number;
  priceAction?: Partial<PriceActionRuleConfig>;
}

const DOLLAR_PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY'];
const FOUR_PAIRS = [...DOLLAR_PAIRS, 'GBPJPY'];

const PLANS: MarketPlan[] = [
  // ---------------------------------------------------------------- Trends
  {
    name: 'Fresh Trend',
    subtitle: 'เทรนด์เพิ่งเริ่ม',
    idea: 'ตามเทรนด์ที่เพิ่งเปลี่ยนทาง',
    entry: 'EMA 20 ตัด EMA 50 บน M15 โดย ADX 20 ขึ้นไป และราคายังไม่ปิดเลยกรอบ Bollinger',
    stop: 'หลังจุดกลับตัวล่าสุด',
    useWhen: 'ราคาเลิกวิ่งทางเดิมและเริ่มไปอีกทาง',
    onChart: 'M15 เส้น EMA 20 กำลังเข้าใกล้หรือเพิ่งตัด EMA 50 และแท่งเริ่มยาวขึ้น',
    market: 'ลอนดอน + นิวยอร์ก',
    avoidWhen: 'ราคาแกว่งขึ้นลงรอบเส้น EMA ทั้งสอง หรือใกล้เวลาข่าวใหญ่',
    style: 'Swing Trend Following',
    riskLevel: 'medium',
    symbols: DOLLAR_PAIRS,
    timeframe: 'M15',
    minCapitalUsd: 600,
    indicators: { EMA: { fastPeriod: 20, slowPeriod: 50 }, ADX: { minThreshold: 20 }, BB: {} },
    slRule: 'swing_hl',
    minRewardRisk: 2,
  },
  {
    name: 'Trend Breakout',
    subtitle: 'เทรนด์ชัด ทำจุดใหม่ต่อ',
    idea: 'ตามเทรนด์ที่ชัดแล้ว',
    entry:
      'แท่ง M15 ปิดเลยยอดล่าสุดในขาขึ้น หรือหลุดก้นล่าสุดในขาลง กราฟใหญ่โดยรวมไปทางเดียวกัน และ ADX 22 ขึ้นไป',
    stop: 'หลังจุดกลับตัวล่าสุด',
    useWhen: 'เทรนด์ชัดทั้งกราฟใหญ่และกราฟเล็ก ราคาพักแล้วกำลังจะไปต่อ',
    onChart: 'D1 และ H4 ยกยอดและยกก้นขึ้นต่อเนื่อง (ขาลงกลับด้าน) และราคาบน M15 อยู่ใกล้ยอดล่าสุด',
    market: 'ลอนดอน + นิวยอร์ก',
    avoidWhen: 'D1 กับ H4 ไปคนละทาง หรือมีแนวใหญ่ขวางอยู่ใกล้มาก',
    style: 'Price Action + Candlestick',
    riskLevel: 'medium',
    symbols: FOUR_PAIRS,
    timeframe: 'M15',
    minCapitalUsd: 400,
    indicators: { PA_MTF: {}, ADX: { minThreshold: 22 } },
    slRule: 'swing_hl',
    minRewardRisk: 2,
  },
  {
    name: 'Deep Pullback',
    subtitle: 'เทรนด์ใหญ่ แต่ย่อลึก',
    idea: 'ซื้อตอนย่อในขาขึ้น หรือขายตอนเด้งในขาลง',
    entry:
      'RSI บน H1 ลงไปถึง 40 แล้วกลับขึ้นมา โดย EMA 50 อยู่เหนือ EMA 200 (ขาลง: RSI ขึ้นถึง 60 แล้วกลับลง โดย EMA 50 อยู่ใต้)',
    stop: 'ห่าง 2 เท่าของ ATR',
    useWhen: 'เทรนด์หลักยังอยู่ แต่ราคาย่อสวนลงมาแรงหรือนานหลายชั่วโมง',
    onChart:
      'H1 เส้น EMA 50 อยู่เหนือ EMA 200 ชัดเจน แต่ราคาลงมาใกล้หรือต่ำกว่า EMA 50 (ขาลงกลับด้าน)',
    market: 'ทุกตลาด',
    avoidWhen: 'EMA 50 กับ EMA 200 พันกัน หรือ D1 หลุดก้นสำคัญไปแล้ว',
    style: 'Swing Trend Following',
    riskLevel: 'medium',
    symbols: FOUR_PAIRS,
    timeframe: 'H1',
    minCapitalUsd: 500,
    indicators: {
      RSI: { oversold: 40, overbought: 60 },
      EMA: { fastPeriod: 50, slowPeriod: 200 },
      ATR: { multiplier: 2 },
    },
    slRule: 'atr_multiple',
    minRewardRisk: 2,
  },
  {
    name: 'Long Swing',
    subtitle: 'เทรนด์ยาวหลายวัน ถือข้ามคืน',
    idea: 'ตามเทรนด์ยาวและถือหลายวัน',
    entry: 'MACD บน H4 ตัดเส้น Signal ไปทางเดียวกับภาพรวมของกราฟวัน สัปดาห์ และเดือน',
    stop: 'ห่าง 2 เท่าของ ATR',
    useWhen: 'ตลาดไปทางเดียวต่อเนื่องเป็นสัปดาห์ และไม่มีเวลาดูกราฟบ่อย',
    onChart: 'D1 และ W1 ไปทางเดียวกัน ส่วน H4 เพิ่งพักและเริ่มไปต่อ',
    market: 'ทุกตลาด',
    avoidWhen: 'ไม่อยากถือข้ามคืนหรือข้ามสุดสัปดาห์ (อาจมีค่า Swap) หรือ D1 แกว่งออกข้าง',
    style: 'Swing Trend Following',
    riskLevel: 'medium',
    symbols: FOUR_PAIRS,
    timeframe: 'H4',
    minCapitalUsd: 700,
    indicators: { MACD: {}, PA_MTF: {}, ATR: { multiplier: 2 } },
    slRule: 'atr_multiple',
    minRewardRisk: 2.5,
    priceAction: { mtfProfile: 'swing' },
  },

  // ---------------------------------------------------------------- Breakouts
  {
    name: 'Opening Range',
    subtitle: 'ทะลุกรอบตอนตลาดเปิด',
    idea: 'ตามแรงซื้อขายตอนตลาดเปิด เข้าได้ตลาดละหนึ่งครั้งต่อวัน',
    entry:
      'แท่ง M15 แท่งแรกปิดนอกกรอบ 30 นาทีแรกของลอนดอนหรือนิวยอร์ก และ D1, H4, H1 โดยรวมไปทางนั้น',
    stop: 'อีกฝั่งของกรอบ',
    goldCapital: '$3,700',
    useWhen: 'ราคานิ่งก่อนตลาดเปิด และรอแรงซื้อขายรอบใหม่',
    onChart: 'M15 แกว่งแคบก่อนเปิด และ H1 กับ D1 เอียงไปทางใดทางหนึ่ง',
    market: 'ลอนดอน + นิวยอร์ก กดเริ่มตั้งแต่ลอนดอนเปิด',
    avoidWhen: 'วันหยุดของอังกฤษหรือสหรัฐ หรือครึ่งชั่วโมงแรกกว้างผิดปกติเพราะข่าว',
    style: 'Opening-Range Breakout (ORB)',
    riskLevel: 'medium',
    symbols: ['GBPUSD', 'EURUSD', 'XAUUSD'],
    timeframe: 'M15',
    minCapitalUsd: 300,
    indicators: { ORB: { orbMinutes: 30 }, PA_MTF: {} },
    slRule: 'opposite_range',
    minRewardRisk: 1.5,
    priceAction: { mtfProfile: 'scalping', mtfBuyMin: 30, mtfSellMax: -30 },
  },
  {
    name: 'Squeeze Break',
    subtitle: 'ตลาดบีบตัว แล้วเลือกทาง',
    idea: 'รอราคาพักในกรอบเล็ก แล้วตามทางที่ทะลุ',
    entry:
      'H1 มี Inside Bar (แท่งเล็กที่อยู่ในแท่งก่อนหน้า) ใกล้แนวที่เคยกลับตัว แล้วแท่งต่อมาปิดเลยแท่งใหญ่ ไปทางเดียวกับเทรนด์ของ EMA 20 และ EMA 50',
    stop: 'อีกฝั่งของแท่งใหญ่',
    useWhen: 'ตลาดวิ่งมาแล้วหยุดพัก แท่งสั้นลงเรื่อย ๆ',
    onChart:
      'H1 มีแท่งเล็กซ้อนอยู่ในแท่งก่อนหน้า ใกล้แนวที่เคยกลับตัว และ EMA 20 ยังอยู่ฝั่งเดียวกับเทรนด์',
    market: 'ลอนดอน + นิวยอร์ก',
    avoidWhen: 'EMA 20 กับ EMA 50 พันกัน หรือคืนวันศุกร์ใกล้ตลาดปิด',
    style: 'Price Action + Candlestick',
    riskLevel: 'medium',
    symbols: DOLLAR_PAIRS,
    timeframe: 'H1',
    minCapitalUsd: 400,
    indicators: { SR_ZONE: {}, EMA: { fastPeriod: 20, slowPeriod: 50 } },
    slRule: 'invalidation_atr',
    minRewardRisk: 2,
    priceAction: {
      nearZoneAtr: 3,
      pinBarEnabled: false,
      engulfingAtZoneEnabled: false,
      insideBarEnabled: true,
    },
  },

  // ---------------------------------------------------------------- No direction
  {
    name: 'Range Box',
    subtitle: 'ไซด์เวย์ กรอบชัด',
    idea: 'ซื้อที่ขอบล่าง ขายที่ขอบบน',
    entry:
      'เกิด Pin Bar หรือ Engulfing บน H1 ที่แนวซึ่งราคาเคยกลับตัว 2 ครั้งขึ้นไป แท่งถัดไปยืนยัน และ ADX ไม่เกิน 25 (ตลาดยังไม่มีเทรนด์)',
    stop: 'หลังแท่งกลับตัว',
    useWhen: 'ราคาขึ้นลงระหว่างแนวเดิมหลายวัน ไม่มีทิศทาง',
    onChart: 'H1 เด้งจากขอบบนและขอบล่างเดิมฝั่งละ 2 ครั้งขึ้นไป และ EMA 50 เกือบเป็นเส้นราบ',
    market: 'เอเชีย + ลอนดอน',
    avoidWhen: 'แท่ง H1 เพิ่งปิดนอกกรอบ หรือกรอบแคบกว่า 3 เท่าของแท่งปกติ',
    style: 'Range Box Trading',
    riskLevel: 'medium',
    symbols: DOLLAR_PAIRS,
    timeframe: 'H1',
    minCapitalUsd: 500,
    indicators: { SR_ZONE: {}, ADX_MAX: { maxThreshold: 25 } },
    slRule: 'invalidation_atr',
    minRewardRisk: 1.5,
  },
  {
    name: 'Quiet Asia',
    subtitle: 'ช่วงเอเชียเงียบ แกว่งแคบ',
    idea: 'เก็บระยะสั้นในกรอบแคบ',
    entry:
      'Stochastic บน M15 กลับตัวจากเขตต่ำกว่า 20 หรือสูงกว่า 80 ขณะราคาชิดแนวรับหรือแนวต้าน และ ADX ไม่เกิน 25 (ตลาดยังไม่มีเทรนด์)',
    stop: 'ห่าง 1.8 เท่าของ ATR',
    useWhen: 'ช่วงเช้าถึงบ่ายที่ตลาดเงียบ ราคาแกว่งแคบ',
    onChart: 'M15 แท่งสั้น สลับเขียวแดง และอยู่ในกรอบของเมื่อคืน',
    market: 'เอเชีย',
    avoidWhen: 'มีข่าวธนาคารกลางญี่ปุ่น หรือราคาวิ่งทางเดียวตั้งแต่เช้า',
    style: 'Range Box Trading',
    riskLevel: 'low',
    symbols: DOLLAR_PAIRS,
    timeframe: 'M15',
    minCapitalUsd: 200,
    indicators: {
      STOCH: {},
      SR_ZONE: {},
      ADX_MAX: { maxThreshold: 25 },
      ATR: { multiplier: 1.8 },
    },
    slRule: 'atr_multiple',
    minRewardRisk: 1.2,
    priceAction: { nearZoneAtr: 0.5 },
  },

  // ---------------------------------------------------------------- Turns
  {
    name: 'Snapback',
    subtitle: 'ราคาวิ่งเกิน แล้วดีดกลับ',
    idea: 'สวนราคาที่วิ่งแรงเกินไป',
    entry:
      'ราคาหลุดกรอบ Bollinger (2.6 เท่า) บน M15 แล้วปิดกลับเข้ามา และ Stochastic กลับตัวแล้ว',
    stop: 'ห่าง 2 เท่าของ ATR',
    goldCapital: '$2,700',
    useWhen: 'ราคาพุ่งหรือดิ่งเร็วผิดปกติ แล้วเริ่มหมดแรง',
    onChart:
      'M15 แท่งยาวทางเดียวติดกันจนออกนอกกรอบ Bollinger และก่อนหน้านั้นตลาดไม่มีเทรนด์',
    market: 'ลอนดอน + นิวยอร์ก',
    avoidWhen: 'เทรนด์ใหญ่แรงทางเดียวทั้งวัน หรือข่าวที่เปลี่ยนทิศตลาดจริง เช่น ดอกเบี้ยผิดคาด',
    style: 'Mean Reversion',
    riskLevel: 'high',
    symbols: ['GBPJPY', 'GBPUSD', 'XAUUSD'],
    timeframe: 'M15',
    minCapitalUsd: 300,
    indicators: { BB: { stdDev: 2.6 }, STOCH: {}, ATR: { multiplier: 2 } },
    slRule: 'atr_multiple',
    minRewardRisk: 1.5,
  },
  {
    name: 'Turning Point',
    subtitle: 'วิ่งมาไกล กลับตัวที่แนวใหญ่',
    idea: 'จับจุดกลับตัวหลังราคาวิ่งมาไกล',
    entry: 'เกิดแท่งเทียนกลับตัวบน H4 ที่แนวซึ่งราคาเคยกลับตัว และแท่งถัดไปยืนยัน',
    stop: 'หลังแท่งกลับตัว',
    useWhen: 'ราคาวิ่งทางเดียวหลายวันจนถึงแนวใหญ่ที่เคยกลับตัว',
    onChart: 'H4 และ D1 มาถึงแนวที่เคยหยุดราคาไว้ 2 ครั้งขึ้นไป และแท่งเริ่มมีไส้ยาว',
    market: 'ทุกตลาด',
    avoidWhen: 'ราคาทำจุดสูงสุดหรือต่ำสุดใหม่ที่ไม่มีแนวเก่าให้เทียบ',
    style: 'Price Action + Candlestick',
    riskLevel: 'high',
    symbols: FOUR_PAIRS,
    timeframe: 'H4',
    minCapitalUsd: 1000,
    indicators: { CANDLE: {}, SR_ZONE: {} },
    slRule: 'invalidation_atr',
    minRewardRisk: 2,
    priceAction: { mtfProfile: 'swing', nearZoneAtr: 1.5 },
  },
];

function indicatorOf([code, values]: [string, Record<string, number>]) {
  const indicator = instantiateIndicatorFromTemplate(templateOf(code)!, 'core');
  const params = indicator.params.map((param) => {
    const value = values[param.key] ?? param.value;
    return { ...param, value, defaultValue: value };
  });
  return { ...indicator, params };
}

/** As the Cockpit would save them */
export const MARKET_PLANS: PlanInput[] = PLANS.map((plan) => {
  const { slRule, minRewardRisk } = plan;
  const cockpit = createDefaultCockpitPreset({
    trigger: Object.keys(plan.indicators)[0] as TriggerCode,
    slRule,
    minRewardRisk,
    flatBy: 'none',
  });
  const description = [
    plan.idea,
    `เข้าเมื่อ: ${plan.entry}`,
    `SL: ${plan.stop}`,
    `TP: ${minRewardRisk} เท่าของระยะ SL`,
  ];
  if (plan.goldCapital) {
    description.push(`ทุนสำหรับทอง: ราว ${plan.goldCapital} ถ้าน้อยกว่านี้ ระบบข้ามเฉพาะทอง`);
  }
  return {
    name: plan.name,
    subtitle: plan.subtitle,
    masterName: 'EABYM',
    masterBadge: 'KB Certified',
    version: 'v1.0',
    riskLevel: plan.riskLevel,
    symbols: plan.symbols,
    timeframe: plan.timeframe,
    style: plan.style,
    monthlyReturnRange: '-', // nobody has measured what they earn
    minCapitalUsd: plan.minCapitalUsd,
    description: description.join('\n'),
    situation: [
      `ใช้เมื่อ: ${plan.useWhen}`,
      `ดูจากกราฟ: ${plan.onChart}`,
      `ตลาดที่แนะนำ: ${plan.market}`,
      `ไม่ควรใช้: ${plan.avoidWhen}`,
    ].join('\n'),
    defaultLot: 0.01,
    defaultRiskPercent: 1,
    defaultMaxOrders: 3,
    indicators: Object.entries(plan.indicators).map(indicatorOf),
    cockpit: { ...cockpit, priceAction: { ...cockpit.priceAction, ...plan.priceAction } },
  };
});

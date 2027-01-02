-- Ten master plans, each for a market of its own, written out from src/data/marketPlans.ts.
-- Nobody has been granted them yet: the Admin does that in Admin Register.
-- 1. Fresh Trend
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '0 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Fresh Trend', 'v1.0', 'เทรนด์เพิ่งเริ่ม',
  'ตามเทรนด์ที่เพิ่งเปลี่ยนทาง
เข้าเมื่อ: EMA 20 ตัด EMA 50 บน M15 โดย ADX 20 ขึ้นไป และราคายังไม่ปิดเลยกรอบ Bollinger
SL: หลังจุดกลับตัวล่าสุด
TP: 2 เท่าของระยะ SL',
  'ใช้เมื่อ: ราคาเลิกวิ่งทางเดิมและเริ่มไปอีกทาง
ดูจากกราฟ: M15 เส้น EMA 20 กำลังเข้าใกล้หรือเพิ่งตัด EMA 50 และแท่งเริ่มยาวขึ้น
ตลาดที่แนะนำ: ลอนดอน + นิวยอร์ก
ไม่ควรใช้: ราคาแกว่งขึ้นลงรอบเส้น EMA ทั้งสอง หรือใกล้เวลาข่าวใหญ่',
  'EABYM', 'KB Certified', 'Swing Trend Following', '{EURUSD,GBPUSD,USDJPY}', 'M15', 'medium', 600,
  '-', 0.01, 1, 3, 'CFG-D3AC11',
  '[
    {"id":"ind-ema","code":"EMA","name":"EMA Crossover / Trend Filter","description":"เส้นค่าเฉลี่ยเคลื่อนที่สำหรับยืนยันทิศทางเทรนด์หลักและจุดเข้าออเดอร์","category":"core","enabled":true,"params":[{"key":"fastPeriod","label":"Fast EMA Period","value":20,"min":3,"max":50,"step":1,"recommendedRange":[7,20],"defaultValue":20},{"key":"slowPeriod","label":"Slow EMA Period","value":50,"min":15,"max":200,"step":1,"recommendedRange":[20,50],"defaultValue":50}],"defaultEnabled":true},
    {"id":"ind-adx","code":"ADX","name":"ADX Trend Strength Filter","description":"หลีกเลี่ยงการเปิดออเดอร์ช่วงตลาด Sideway ที่ไม่มีแรงเทรนด์","category":"core","enabled":true,"params":[{"key":"period","label":"ADX Period","value":14,"min":7,"max":28,"step":1,"defaultValue":14},{"key":"minThreshold","label":"ขั้นต่ำความแรงเทรนด์ (Min ADX)","value":20,"min":12,"max":40,"step":1,"recommendedRange":[20,28],"defaultValue":20}],"defaultEnabled":true},
    {"id":"ind-bb","code":"BB","name":"Bollinger Bands Volatility","description":"ระบุกรอบความผันผวนบีบตัวหรือจุดกลับตัวบริเวณขอบกรอบ","category":"core","enabled":true,"params":[{"key":"period","label":"BB Period","value":20,"min":10,"max":50,"step":1,"defaultValue":20},{"key":"stdDev","label":"Std Deviation","value":2,"min":1.5,"max":3.2,"step":0.1,"unit":"σ","defaultValue":2}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2,"slRule":"swing_hl","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"EMA"
  }'
FROM plan;
--> statement-breakpoint
-- 2. Trend Breakout
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '1 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Trend Breakout', 'v1.0', 'เทรนด์ชัด ทำจุดใหม่ต่อ',
  'ตามเทรนด์ที่ชัดแล้ว
เข้าเมื่อ: แท่ง M15 ปิดเลยยอดล่าสุดในขาขึ้น หรือหลุดก้นล่าสุดในขาลง กราฟใหญ่โดยรวมไปทางเดียวกัน และ ADX 22 ขึ้นไป
SL: หลังจุดกลับตัวล่าสุด
TP: 2 เท่าของระยะ SL',
  'ใช้เมื่อ: เทรนด์ชัดทั้งกราฟใหญ่และกราฟเล็ก ราคาพักแล้วกำลังจะไปต่อ
ดูจากกราฟ: D1 และ H4 ยกยอดและยกก้นขึ้นต่อเนื่อง (ขาลงกลับด้าน) และราคาบน M15 อยู่ใกล้ยอดล่าสุด
ตลาดที่แนะนำ: ลอนดอน + นิวยอร์ก
ไม่ควรใช้: D1 กับ H4 ไปคนละทาง หรือมีแนวใหญ่ขวางอยู่ใกล้มาก',
  'EABYM', 'KB Certified', 'Price Action + Candlestick', '{EURUSD,GBPUSD,USDJPY,GBPJPY}', 'M15', 'medium', 400,
  '-', 0.01, 1, 3, 'CFG-565DAC',
  '[
    {"id":"ind-pa-mtf","code":"PA_MTF","name":"Price Action Structure & MTF Score (KB Part B)","description":"อ่านโครงสร้าง HH/HL/LH/LL, คำนวณคะแนนทิศหลาย TF และยืนยัน BOS พร้อมเตือน CHoCH สวนทาง","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-adx","code":"ADX","name":"ADX Trend Strength Filter","description":"หลีกเลี่ยงการเปิดออเดอร์ช่วงตลาด Sideway ที่ไม่มีแรงเทรนด์","category":"core","enabled":true,"params":[{"key":"period","label":"ADX Period","value":14,"min":7,"max":28,"step":1,"defaultValue":14},{"key":"minThreshold","label":"ขั้นต่ำความแรงเทรนด์ (Min ADX)","value":22,"min":12,"max":40,"step":1,"recommendedRange":[20,28],"defaultValue":22}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2,"slRule":"swing_hl","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"PA_MTF"
  }'
FROM plan;
--> statement-breakpoint
-- 3. Deep Pullback
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '2 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Deep Pullback', 'v1.0', 'เทรนด์ใหญ่ แต่ย่อลึก',
  'ซื้อตอนย่อในขาขึ้น หรือขายตอนเด้งในขาลง
เข้าเมื่อ: RSI บน H1 ลงไปถึง 40 แล้วกลับขึ้นมา โดย EMA 50 อยู่เหนือ EMA 200 (ขาลง: RSI ขึ้นถึง 60 แล้วกลับลง โดย EMA 50 อยู่ใต้)
SL: ห่าง 2 เท่าของ ATR
TP: 2 เท่าของระยะ SL',
  'ใช้เมื่อ: เทรนด์หลักยังอยู่ แต่ราคาย่อสวนลงมาแรงหรือนานหลายชั่วโมง
ดูจากกราฟ: H1 เส้น EMA 50 อยู่เหนือ EMA 200 ชัดเจน แต่ราคาลงมาใกล้หรือต่ำกว่า EMA 50 (ขาลงกลับด้าน)
ตลาดที่แนะนำ: ทุกตลาด
ไม่ควรใช้: EMA 50 กับ EMA 200 พันกัน หรือ D1 หลุดก้นสำคัญไปแล้ว',
  'EABYM', 'KB Certified', 'Swing Trend Following', '{EURUSD,GBPUSD,USDJPY,GBPJPY}', 'H1', 'medium', 500,
  '-', 0.01, 1, 3, 'CFG-6DD0F8',
  '[
    {"id":"ind-rsi","code":"RSI","name":"RSI Momentum Filter","description":"กรองภาวะ Overbought / Oversold เพื่อลดโอกาสเข้าออเดอร์ปลายเทรนด์","category":"core","enabled":true,"params":[{"key":"period","label":"RSI Period","value":14,"min":5,"max":28,"step":1,"recommendedRange":[10,16],"defaultValue":14},{"key":"overbought","label":"Overbought Level","value":60,"min":60,"max":85,"step":1,"recommendedRange":[68,75],"defaultValue":60},{"key":"oversold","label":"Oversold Level","value":40,"min":15,"max":40,"step":1,"recommendedRange":[25,32],"defaultValue":40}],"defaultEnabled":true},
    {"id":"ind-ema","code":"EMA","name":"EMA Crossover / Trend Filter","description":"เส้นค่าเฉลี่ยเคลื่อนที่สำหรับยืนยันทิศทางเทรนด์หลักและจุดเข้าออเดอร์","category":"core","enabled":true,"params":[{"key":"fastPeriod","label":"Fast EMA Period","value":50,"min":3,"max":50,"step":1,"recommendedRange":[7,20],"defaultValue":50},{"key":"slowPeriod","label":"Slow EMA Period","value":200,"min":15,"max":200,"step":1,"recommendedRange":[20,50],"defaultValue":200}],"defaultEnabled":true},
    {"id":"ind-atr","code":"ATR","name":"ATR Dynamic SL","description":"วัดความผันผวนจริงเพื่อใช้คิดระยะ Stop Loss ไม่บอกทิศ","category":"core","enabled":true,"params":[{"key":"period","label":"ATR Period","value":14,"min":7,"max":28,"step":1,"recommendedRange":[12,18],"defaultValue":14},{"key":"multiplier","label":"SL Multiplier","value":2,"min":1,"max":3.5,"step":0.1,"unit":"x","recommendedRange":[1.5,2.2],"defaultValue":2}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2,"slRule":"atr_multiple","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"RSI"
  }'
FROM plan;
--> statement-breakpoint
-- 4. Long Swing
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '3 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Long Swing', 'v1.0', 'เทรนด์ยาวหลายวัน ถือข้ามคืน',
  'ตามเทรนด์ยาวและถือหลายวัน
เข้าเมื่อ: MACD บน H4 ตัดเส้น Signal ไปทางเดียวกับภาพรวมของกราฟวัน สัปดาห์ และเดือน
SL: ห่าง 2 เท่าของ ATR
TP: 2.5 เท่าของระยะ SL',
  'ใช้เมื่อ: ตลาดไปทางเดียวต่อเนื่องเป็นสัปดาห์ และไม่มีเวลาดูกราฟบ่อย
ดูจากกราฟ: D1 และ W1 ไปทางเดียวกัน ส่วน H4 เพิ่งพักและเริ่มไปต่อ
ตลาดที่แนะนำ: ทุกตลาด
ไม่ควรใช้: ไม่อยากถือข้ามคืนหรือข้ามสุดสัปดาห์ (อาจมีค่า Swap) หรือ D1 แกว่งออกข้าง',
  'EABYM', 'KB Certified', 'Swing Trend Following', '{EURUSD,GBPUSD,USDJPY,GBPJPY}', 'H4', 'medium', 700,
  '-', 0.01, 1, 3, 'CFG-6576FD',
  '[
    {"id":"ind-macd","code":"MACD","name":"MACD Trend Confirmation","description":"ยืนยันทิศทางโมเมนตัมด้วยเส้น Signal และ Histogram ฝั่งเดียวกับสัญญาณหลัก","category":"core","enabled":true,"params":[{"key":"fast","label":"Fast EMA","value":12,"min":6,"max":20,"step":1,"defaultValue":12},{"key":"slow","label":"Slow EMA","value":26,"min":18,"max":40,"step":1,"defaultValue":26},{"key":"signal","label":"Signal Line","value":9,"min":5,"max":15,"step":1,"defaultValue":9}],"defaultEnabled":true},
    {"id":"ind-pa-mtf","code":"PA_MTF","name":"Price Action Structure & MTF Score (KB Part B)","description":"อ่านโครงสร้าง HH/HL/LH/LL, คำนวณคะแนนทิศหลาย TF และยืนยัน BOS พร้อมเตือน CHoCH สวนทาง","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-atr","code":"ATR","name":"ATR Dynamic SL","description":"วัดความผันผวนจริงเพื่อใช้คิดระยะ Stop Loss ไม่บอกทิศ","category":"core","enabled":true,"params":[{"key":"period","label":"ATR Period","value":14,"min":7,"max":28,"step":1,"recommendedRange":[12,18],"defaultValue":14},{"key":"multiplier","label":"SL Multiplier","value":2,"min":1,"max":3.5,"step":0.1,"unit":"x","recommendedRange":[1.5,2.2],"defaultValue":2}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"swing","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2.5,"slRule":"atr_multiple","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"MACD"
  }'
FROM plan;
--> statement-breakpoint
-- 5. Opening Range
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '4 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Opening Range', 'v1.0', 'ทะลุกรอบตอนตลาดเปิด',
  'ตามแรงซื้อขายตอนตลาดเปิด เข้าได้ตลาดละหนึ่งครั้งต่อวัน
เข้าเมื่อ: แท่ง M15 แท่งแรกปิดนอกกรอบ 30 นาทีแรกของลอนดอนหรือนิวยอร์ก และ D1, H4, H1 โดยรวมไปทางนั้น
SL: อีกฝั่งของกรอบ
TP: 1.5 เท่าของระยะ SL
ทุนสำหรับทอง: ราว $3,700 ถ้าน้อยกว่านี้ ระบบข้ามเฉพาะทอง',
  'ใช้เมื่อ: ราคานิ่งก่อนตลาดเปิด และรอแรงซื้อขายรอบใหม่
ดูจากกราฟ: M15 แกว่งแคบก่อนเปิด และ H1 กับ D1 เอียงไปทางใดทางหนึ่ง
ตลาดที่แนะนำ: ลอนดอน + นิวยอร์ก กดเริ่มตั้งแต่ลอนดอนเปิด
ไม่ควรใช้: วันหยุดของอังกฤษหรือสหรัฐ หรือครึ่งชั่วโมงแรกกว้างผิดปกติเพราะข่าว',
  'EABYM', 'KB Certified', 'Opening-Range Breakout (ORB)', '{GBPUSD,EURUSD,XAUUSD}', 'M15', 'medium', 300,
  '-', 0.01, 1, 3, 'CFG-FCA1B3',
  '[
    {"id":"ind-orb","code":"ORB","name":"Opening-Range Breakout Gate (Day-Trader)","description":"กำหนดกรอบ Opening Range ช่วงเปิดตลาด London/NY เข้าเมื่อแท่งแรกปิดทะลุกรอบ (1 ครั้ง/session)","category":"core","enabled":true,"params":[{"key":"orbMinutes","label":"ระยะกรอบเปิดตลาด (นาที)","value":30,"min":5,"max":60,"step":5,"unit":"m","recommendedRange":[15,30],"defaultValue":30}],"defaultEnabled":true},
    {"id":"ind-pa-mtf","code":"PA_MTF","name":"Price Action Structure & MTF Score (KB Part B)","description":"อ่านโครงสร้าง HH/HL/LH/LL, คำนวณคะแนนทิศหลาย TF และยืนยัน BOS พร้อมเตือน CHoCH สวนทาง","category":"core","enabled":true,"params":[],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"scalping","mtfBuyMin":30,"mtfSellMax":-30,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":1.5,"slRule":"opposite_range","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"ORB"
  }'
FROM plan;
--> statement-breakpoint
-- 6. Squeeze Break
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '5 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Squeeze Break', 'v1.0', 'ตลาดบีบตัว แล้วเลือกทาง',
  'รอราคาพักในกรอบเล็ก แล้วตามทางที่ทะลุ
เข้าเมื่อ: H1 มี Inside Bar (แท่งเล็กที่อยู่ในแท่งก่อนหน้า) ใกล้แนวที่เคยกลับตัว แล้วแท่งต่อมาปิดเลยแท่งใหญ่ ไปทางเดียวกับเทรนด์ของ EMA 20 และ EMA 50
SL: อีกฝั่งของแท่งใหญ่
TP: 2 เท่าของระยะ SL',
  'ใช้เมื่อ: ตลาดวิ่งมาแล้วหยุดพัก แท่งสั้นลงเรื่อย ๆ
ดูจากกราฟ: H1 มีแท่งเล็กซ้อนอยู่ในแท่งก่อนหน้า ใกล้แนวที่เคยกลับตัว และ EMA 20 ยังอยู่ฝั่งเดียวกับเทรนด์
ตลาดที่แนะนำ: ลอนดอน + นิวยอร์ก
ไม่ควรใช้: EMA 20 กับ EMA 50 พันกัน หรือคืนวันศุกร์ใกล้ตลาดปิด',
  'EABYM', 'KB Certified', 'Price Action + Candlestick', '{EURUSD,GBPUSD,USDJPY}', 'H1', 'medium', 400,
  '-', 0.01, 1, 3, 'CFG-9A55F2',
  '[
    {"id":"ind-sr-zone","code":"SR_ZONE","name":"S/R Zone & Pin Bar Filter (KB B3–B4)","description":"หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-ema","code":"EMA","name":"EMA Crossover / Trend Filter","description":"เส้นค่าเฉลี่ยเคลื่อนที่สำหรับยืนยันทิศทางเทรนด์หลักและจุดเข้าออเดอร์","category":"core","enabled":true,"params":[{"key":"fastPeriod","label":"Fast EMA Period","value":20,"min":3,"max":50,"step":1,"recommendedRange":[7,20],"defaultValue":20},{"key":"slowPeriod","label":"Slow EMA Period","value":50,"min":15,"max":200,"step":1,"recommendedRange":[20,50],"defaultValue":50}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":3,"pinBarEnabled":false,"pinNoseBars":2,"engulfingAtZoneEnabled":false,"insideBarEnabled":true,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2,"slRule":"invalidation_atr","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"SR_ZONE"
  }'
FROM plan;
--> statement-breakpoint
-- 7. Range Box
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '6 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Range Box', 'v1.0', 'ไซด์เวย์ กรอบชัด',
  'ซื้อที่ขอบล่าง ขายที่ขอบบน
เข้าเมื่อ: เกิด Pin Bar หรือ Engulfing บน H1 ที่แนวซึ่งราคาเคยกลับตัว 2 ครั้งขึ้นไป แท่งถัดไปยืนยัน และ ADX ไม่เกิน 25 (ตลาดยังไม่มีเทรนด์)
SL: หลังแท่งกลับตัว
TP: 1.5 เท่าของระยะ SL',
  'ใช้เมื่อ: ราคาขึ้นลงระหว่างแนวเดิมหลายวัน ไม่มีทิศทาง
ดูจากกราฟ: H1 เด้งจากขอบบนและขอบล่างเดิมฝั่งละ 2 ครั้งขึ้นไป และ EMA 50 เกือบเป็นเส้นราบ
ตลาดที่แนะนำ: เอเชีย + ลอนดอน
ไม่ควรใช้: แท่ง H1 เพิ่งปิดนอกกรอบ หรือกรอบแคบกว่า 3 เท่าของแท่งปกติ',
  'EABYM', 'KB Certified', 'Range Box Trading', '{EURUSD,GBPUSD,USDJPY}', 'H1', 'medium', 500,
  '-', 0.01, 1, 3, 'CFG-D02D24',
  '[
    {"id":"ind-sr-zone","code":"SR_ZONE","name":"S/R Zone & Pin Bar Filter (KB B3–B4)","description":"หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-adx-max","code":"ADX_MAX","name":"ADX Sideway Filter","description":"หลีกเลี่ยงการเปิดออเดอร์ในกรอบเมื่อตลาดเริ่มมีเทรนด์","category":"core","enabled":true,"params":[{"key":"period","label":"ADX Period","value":14,"min":7,"max":28,"step":1,"defaultValue":14},{"key":"maxThreshold","label":"ขั้นสูงสุดความแรงเทรนด์ (Max ADX)","value":25,"min":12,"max":40,"step":1,"recommendedRange":[20,28],"defaultValue":25}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":1.5,"slRule":"invalidation_atr","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"SR_ZONE"
  }'
FROM plan;
--> statement-breakpoint
-- 8. Quiet Asia
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '7 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Quiet Asia', 'v1.0', 'ช่วงเอเชียเงียบ แกว่งแคบ',
  'เก็บระยะสั้นในกรอบแคบ
เข้าเมื่อ: Stochastic บน M15 กลับตัวจากเขตต่ำกว่า 20 หรือสูงกว่า 80 ขณะราคาชิดแนวรับหรือแนวต้าน และ ADX ไม่เกิน 25 (ตลาดยังไม่มีเทรนด์)
SL: ห่าง 1.8 เท่าของ ATR
TP: 1.2 เท่าของระยะ SL',
  'ใช้เมื่อ: ช่วงเช้าถึงบ่ายที่ตลาดเงียบ ราคาแกว่งแคบ
ดูจากกราฟ: M15 แท่งสั้น สลับเขียวแดง และอยู่ในกรอบของเมื่อคืน
ตลาดที่แนะนำ: เอเชีย
ไม่ควรใช้: มีข่าวธนาคารกลางญี่ปุ่น หรือราคาวิ่งทางเดียวตั้งแต่เช้า',
  'EABYM', 'KB Certified', 'Range Box Trading', '{EURUSD,GBPUSD,USDJPY}', 'M15', 'low', 200,
  '-', 0.01, 1, 3, 'CFG-87B5C7',
  '[
    {"id":"ind-stoch","code":"STOCH","name":"Stochastic Reversal Cross","description":"รอเส้น %K ตัด %D เพื่อยืนยันจุดกลับตัวระยะสั้น","category":"core","enabled":true,"params":[{"key":"kPeriod","label":"%K Period","value":14,"min":5,"max":21,"step":1,"defaultValue":14},{"key":"dPeriod","label":"%D Period","value":3,"min":2,"max":9,"step":1,"defaultValue":3}],"defaultEnabled":true},
    {"id":"ind-sr-zone","code":"SR_ZONE","name":"S/R Zone & Pin Bar Filter (KB B3–B4)","description":"หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-adx-max","code":"ADX_MAX","name":"ADX Sideway Filter","description":"หลีกเลี่ยงการเปิดออเดอร์ในกรอบเมื่อตลาดเริ่มมีเทรนด์","category":"core","enabled":true,"params":[{"key":"period","label":"ADX Period","value":14,"min":7,"max":28,"step":1,"defaultValue":14},{"key":"maxThreshold","label":"ขั้นสูงสุดความแรงเทรนด์ (Max ADX)","value":25,"min":12,"max":40,"step":1,"recommendedRange":[20,28],"defaultValue":25}],"defaultEnabled":true},
    {"id":"ind-atr","code":"ATR","name":"ATR Dynamic SL","description":"วัดความผันผวนจริงเพื่อใช้คิดระยะ Stop Loss ไม่บอกทิศ","category":"core","enabled":true,"params":[{"key":"period","label":"ATR Period","value":14,"min":7,"max":28,"step":1,"recommendedRange":[12,18],"defaultValue":14},{"key":"multiplier","label":"SL Multiplier","value":1.8,"min":1,"max":3.5,"step":0.1,"unit":"x","recommendedRange":[1.5,2.2],"defaultValue":1.8}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":1.2,"slRule":"atr_multiple","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"STOCH"
  }'
FROM plan;
--> statement-breakpoint
-- 9. Snapback
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '8 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Snapback', 'v1.0', 'ราคาวิ่งเกิน แล้วดีดกลับ',
  'สวนราคาที่วิ่งแรงเกินไป
เข้าเมื่อ: ราคาหลุดกรอบ Bollinger (2.6 เท่า) บน M15 แล้วปิดกลับเข้ามา และ Stochastic กลับตัวแล้ว
SL: ห่าง 2 เท่าของ ATR
TP: 1.5 เท่าของระยะ SL
ทุนสำหรับทอง: ราว $2,700 ถ้าน้อยกว่านี้ ระบบข้ามเฉพาะทอง',
  'ใช้เมื่อ: ราคาพุ่งหรือดิ่งเร็วผิดปกติ แล้วเริ่มหมดแรง
ดูจากกราฟ: M15 แท่งยาวทางเดียวติดกันจนออกนอกกรอบ Bollinger และก่อนหน้านั้นตลาดไม่มีเทรนด์
ตลาดที่แนะนำ: ลอนดอน + นิวยอร์ก
ไม่ควรใช้: เทรนด์ใหญ่แรงทางเดียวทั้งวัน หรือข่าวที่เปลี่ยนทิศตลาดจริง เช่น ดอกเบี้ยผิดคาด',
  'EABYM', 'KB Certified', 'Mean Reversion', '{GBPJPY,GBPUSD,XAUUSD}', 'M15', 'high', 300,
  '-', 0.01, 1, 3, 'CFG-149B1E',
  '[
    {"id":"ind-bb","code":"BB","name":"Bollinger Bands Volatility","description":"ระบุกรอบความผันผวนบีบตัวหรือจุดกลับตัวบริเวณขอบกรอบ","category":"core","enabled":true,"params":[{"key":"period","label":"BB Period","value":20,"min":10,"max":50,"step":1,"defaultValue":20},{"key":"stdDev","label":"Std Deviation","value":2.6,"min":1.5,"max":3.2,"step":0.1,"unit":"σ","defaultValue":2.6}],"defaultEnabled":true},
    {"id":"ind-stoch","code":"STOCH","name":"Stochastic Reversal Cross","description":"รอเส้น %K ตัด %D เพื่อยืนยันจุดกลับตัวระยะสั้น","category":"core","enabled":true,"params":[{"key":"kPeriod","label":"%K Period","value":14,"min":5,"max":21,"step":1,"defaultValue":14},{"key":"dPeriod","label":"%D Period","value":3,"min":2,"max":9,"step":1,"defaultValue":3}],"defaultEnabled":true},
    {"id":"ind-atr","code":"ATR","name":"ATR Dynamic SL","description":"วัดความผันผวนจริงเพื่อใช้คิดระยะ Stop Loss ไม่บอกทิศ","category":"core","enabled":true,"params":[{"key":"period","label":"ATR Period","value":14,"min":7,"max":28,"step":1,"recommendedRange":[12,18],"defaultValue":14},{"key":"multiplier","label":"SL Multiplier","value":2,"min":1,"max":3.5,"step":0.1,"unit":"x","recommendedRange":[1.5,2.2],"defaultValue":2}],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"standard","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":0.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":1.5,"slRule":"atr_multiple","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"BB"
  }'
FROM plan;
--> statement-breakpoint
-- 10. Turning Point
WITH plan AS (
  INSERT INTO master_plans (created_at) VALUES (now() + interval '9 milliseconds') RETURNING id
)
INSERT INTO master_plan_versions (
  master_plan_id, revision, name, version_label, subtitle, description, situation,
  master_name, master_badge, style, symbols, timeframe, risk_level, min_capital_usd,
  monthly_return_range, default_lot, default_risk_percent, default_max_orders, config_hash,
  indicators, cockpit
) SELECT
  id, 1, 'Turning Point', 'v1.0', 'วิ่งมาไกล กลับตัวที่แนวใหญ่',
  'จับจุดกลับตัวหลังราคาวิ่งมาไกล
เข้าเมื่อ: เกิดแท่งเทียนกลับตัวบน H4 ที่แนวซึ่งราคาเคยกลับตัว และแท่งถัดไปยืนยัน
SL: หลังแท่งกลับตัว
TP: 2 เท่าของระยะ SL',
  'ใช้เมื่อ: ราคาวิ่งทางเดียวหลายวันจนถึงแนวใหญ่ที่เคยกลับตัว
ดูจากกราฟ: H4 และ D1 มาถึงแนวที่เคยหยุดราคาไว้ 2 ครั้งขึ้นไป และแท่งเริ่มมีไส้ยาว
ตลาดที่แนะนำ: ทุกตลาด
ไม่ควรใช้: ราคาทำจุดสูงสุดหรือต่ำสุดใหม่ที่ไม่มีแนวเก่าให้เทียบ',
  'EABYM', 'KB Certified', 'Price Action + Candlestick', '{EURUSD,GBPUSD,USDJPY,GBPJPY}', 'H4', 'high', 1000,
  '-', 0.01, 1, 3, 'CFG-1B8A01',
  '[
    {"id":"ind-candle","code":"CANDLE","name":"Candlestick Pattern Filter (KB Part A)","description":"สแกนแท่งปิด (shift 1) ตรวจรูปแบบ 3→2→1 แท่ง พร้อมตัวกรองขนาด ATR, Tick Volume และแท่งยืนยัน","category":"core","enabled":true,"params":[],"defaultEnabled":true},
    {"id":"ind-sr-zone","code":"SR_ZONE","name":"S/R Zone & Pin Bar Filter (KB B3–B4)","description":"หาโซนแนวรับ/แนวต้านจาก Swing ซ้ำ ≥ 2 จุด กรองเข้าเฉพาะเมื่อราคาถึงโซน","category":"core","enabled":true,"params":[],"defaultEnabled":true}
  ]',
  '{
    "candlestick":{"patterns":["hammer","shooting_star","bullish_engulfing","bearish_engulfing","morning_star","evening_star"],"confirmBars":1,"minRangeAtr":0.8,"shadowBodyMult":2,"shadowRangePct":60,"penetrationPct":50,"gapTolAtr":0.05,"volMult":1.2,"trendEmaPeriod":20,"trendMinAtr":1,"slBufferAtr":0.3,"minConfidenceScore":3},
    "priceAction":{"mtfProfile":"swing","mtfBuyMin":40,"mtfSellMax":-40,"swingStrength":2,"swingMinAtr":1,"structureEqualAtr":0.1,"bosBufferAtr":0.1,"triggerWindowBars":8,"srLookback":200,"zoneWidthAtr":0.5,"minTouches":2,"nearZoneAtr":1.5,"pinBarEnabled":true,"pinNoseBars":2,"engulfingAtZoneEnabled":true,"insideBarEnabled":false,"insideBarStrict":false,"rangeMode":false},
    "dayTraderGate":{"minRewardRisk":2,"slRule":"invalidation_atr","trailingOnlyReduceRisk":true,"rejectMinLotOversize":true,"maxSpreadX":2.5,"minStopSpreadX":2,"maxTradesPerDay":6,"oncePerSession":true,"closedBarOnly":true,"flatBy":"none"},
    "trigger":"CANDLE"
  }'
FROM plan;

# ฐานข้อมูล

ข้อมูลของ EABYM อยู่ใน Neon Postgres (สิงคโปร์) 22 ตาราง โครงสร้างทั้งหมดอยู่ใน [db/schema.ts](../db/schema.ts)

> หน้า Login, เทรดตาม Plan, โปรไฟล์ & บัญชี, Admin Register และ Setup Plan Cockpit ใช้ข้อมูลจริงผ่าน API แล้ว ดู [api.md](api.md) ส่วนภาพรวมพอร์ต, Technical & Plan และการแจ้งเตือนยังใช้ข้อมูลตัวอย่างและซ่อนอยู่ใน Production

## ข้อมูลแต่ละหน้าอยู่ตารางไหน

### Login

| บนหน้าจอ | ที่เก็บ |
|---|---|
| อีเมลหรือรหัสสมาชิก, รหัสผ่าน | `users`: `email`, `member_code`, `password_hash` |
| แยก Admin กับลูกค้า | `users.role` |
| บัญชีถูกระงับ | `customers.status` |
| การเข้าสู่ระบบที่ยังใช้อยู่ | `sessions` |
| แบบฟอร์มสมัครสมาชิก | `sign_ups` จนกว่า Admin จะตอบ |

### แถบเมนู

| บนหน้าจอ | ที่เก็บ |
|---|---|
| ชื่อลูกค้า, บัญชีเทรดที่เลือกได้ | `users`, `trading_accounts` |
| VPS และค่า ms | `broker_connections` |
| สถานะ EA, Uptime | `ea_settings`: `status`, `started_at` |
| ตัวเลขบนกระดิ่ง | นับจาก `notifications` ที่ `read_at` ยังว่าง |

### ภาพรวมพอร์ต

| บนหน้าจอ | ที่เก็บ |
|---|---|
| แผนที่ใช้อยู่, "มีค่า Config รอซิงค์" | `ea_settings` |
| Start, Resume, Soft Stop, Stop, ปิดทุกออเดอร์, ปิดออเดอร์นี้ | `ea_commands` |
| Balance, Margin | `trading_accounts` |
| กำหนดการเชื่อมต่อโบรกเกอร์: โบรกเกอร์, Server | `trading_accounts`: `broker_id`, `server` |
| กำหนดการเชื่อมต่อโบรกเกอร์: Password | `broker_connections` (เข้ารหัส) |
| ออเดอร์ที่เปิดอยู่ | `open_positions` |

> หน้านี้ยังใช้ข้อมูลตัวอย่าง บัญชีจริงเพิ่มได้ที่หน้าโปรไฟล์ & บัญชี

### Technical & Plan

| บนหน้าจอ | ที่เก็บ |
|---|---|
| Plan ที่มีสิทธิ์ใช้งาน | `customer_plan_grants`, `master_plan_versions` |
| Plan ส่วนตัว | `personal_plans` |
| ค่า Indicator และ Risk Guard ที่ปรับอยู่ | `ea_settings` แยกตามบัญชีเทรด |
| ซิงค์ค่าไป EA | `ea_config_snapshots`, `ea_commands` |

### เทรดตาม Plan

| บนหน้าจอ | ที่เก็บ |
|---|---|
| Plan ที่เลือก, กำลังทำงานหรือหยุด, เริ่มเมื่อ | `ea_settings`: `master_plan_id`, `status`, `started_at` |
| ค่าของ Plan ที่ใช้อยู่, ตลาดที่เลือก (`session_filter`) | `ea_config_snapshots` หนึ่งแถวต่อการกดเริ่มหนึ่งครั้ง `ea_settings.synced_config_id` ชี้ไปที่แถวของครั้งล่าสุด |
| ตรวจล่าสุด, เหตุผลที่ตรวจไม่ได้ | `ea_settings`: `checked_at`, `check_note` |
| คำจำกัดความ, สถานการณ์ที่ใช้ | `master_plan_versions`: `description`, `situation` (ว่างได้ Plan ที่สร้างก่อนมีช่องนี้จะไม่มี) |
| สัญญาณล่าสุด | `plan_signals` หนึ่งแถวต่อบัญชี คู่เงิน และแท่ง มีค่าของออเดอร์ครบเมื่อเข้าเงื่อนไข ไม่อย่างนั้นมีเหตุผลแทน |

### การแจ้งเตือน

| บนหน้าจอ | ที่เก็บ |
|---|---|
| รายการแจ้งเตือน, อ่านแล้ว | `notifications` แยกตามผู้รับ |
| ช่องทาง, เงื่อนไข, เกณฑ์, โหมดห้ามรบกวน | `notification_settings` |
| ชื่อ LINE และ Telegram | `customers`: `line_handle`, `telegram_handle` |

### โปรไฟล์ & บัญชี

| บนหน้าจอ | ที่เก็บ |
|---|---|
| Plan ที่สมัครไว้ | `customer_plan_grants` และรุ่นล่าสุดของแต่ละ Plan ใน `master_plan_versions` |
| ชื่อ, อีเมล | `users` |
| เบอร์โทร, แพ็กเกจ, วันหมดอายุ, โซนเวลา | `customers`, `package_tiers` |
| รายชื่อโบรกเกอร์, ประเภทบัญชี, Leverage, Spread, Commission | `brokers` ส่วนบัญชี Exness ใช้ `account_type` และ `leverage` ใน `trading_accounts` |
| เพิ่มโบรกเกอร์ | `brokers` ที่ `owner_customer_id` เป็นลูกค้าคนนั้น คนอื่นมองไม่เห็น |
| สถานะการเชื่อมต่อ, ทดสอบ Ping | `broker_connections`, `ea_commands` |
| เชื่อมบัญชี Exness | `broker_connections`: `api_key_id` และ Private key ที่เข้ารหัสใน `password_*` |
| บัญชีเทรด | `trading_accounts` |
| ออเดอร์ที่เปิดอยู่ | `open_positions` |
| ประวัติออเดอร์ | `closed_trades` หนึ่งแถวต่อการปิดหนึ่งครั้ง ออเดอร์ที่ทยอยปิดจึงมีหลายแถว |

### Admin Register

| บนหน้าจอ | ที่เก็บ |
|---|---|
| คำขอสมัครรออนุมัติ | `sign_ups` อนุมัติแล้วย้ายไป `users` และ `customers` ปฏิเสธแล้วลบ |
| ข้อมูลลูกค้าและแพ็กเกจ | `users`, `customers` |
| สิทธิ์ Plan | `customer_plan_grants` |
| Plan ที่ติ๊กให้ตามแพ็กเกจ | `package_tier_plans` |
| บันทึกภายใน | `customers.notes` ลูกค้าอ่านไม่ได้ |
| Active / Suspended | `customers.status` |

### Setup Plan Cockpit

| บนหน้าจอ | ที่เก็บ |
|---|---|
| BAY 01 ข้อมูล Plan & ตลาด | คอลัมน์ใน `master_plan_versions` |
| BAY 02 แท่งเทียน, BAY 03 Price Action / MTF | `master_plan_versions.cockpit` |
| BAY 04 Indicators | `master_plan_versions.indicators` ส่วนตัวจับจังหวะอยู่ใน `cockpit.trigger` |
| BAY 05 Risk Gate | `cockpit` ส่วน Lot, ความเสี่ยงต่อไม้ และจำนวนออเดอร์อยู่ใน `default_lot`, `default_risk_percent`, `default_max_orders` |
| HASH | `master_plan_versions.config_hash` |
| ลบ Plan | `master_plans.archived_at` |

[Plan ตั้งต้น 10 แบบ](strategy.md#plan-ตั้งต้น-10-แบบ)มากับ [0013_market_plans.sql](../db/migrations/0013_market_plans.sql) ทั้ง Production และ Preview ยังไม่มีลูกค้าคนไหนได้สิทธิ์ และไม่ได้เป็นค่าเริ่มต้นของแพ็กเกจไหน หลังจากนั้นแก้หรือลบใน Cockpit ได้เหมือน Plan อื่น `npm run db:seed` ล้าง Plan ใน Preview แล้วรันไฟล์นี้ซ้ำเพื่อใส่กลับ

### ค่าที่ไม่ได้เก็บ

- **คำนวณตอนแสดง:** Equity (เฉพาะบัญชีที่โบรกเกอร์ไม่ได้บอกมา), Floating P/L, Free Margin, Margin Level, P/L วันนี้, Win Rate, Profit Factor, ระยะเวลาออเดอร์, จำนวนผู้ใช้ Plan
- **อยู่ในเบราว์เซอร์:** โหมดสี, แท็บที่เปิดอยู่
- **อยู่ในโค้ด:** คลังความรู้และตัวเลือกใน Cockpit ([knowledgeLibrary.ts](../src/data/knowledgeLibrary.ts)) เพราะไม่มีหน้าไหนแก้ไขได้

ส่วน `engine_logs` (บันทึกการทำงานของ EA) มีตารางแล้ว แต่ยังไม่มีหน้าไหนแสดง

ไม่เก็บผลตรวจเอกสารยืนยันตัวตน (KYC) เพราะ EABYM ทำไว้ใช้เอง ไม่ได้ขาย คอลัมน์ `customers.kyc_verified` เดิมลบไปแล้วใน [0004_drop_kyc_verified.sql](../db/migrations/0004_drop_kyc_verified.sql)

## ใครเข้าถึงอะไรได้

- เบราว์เซอร์ไม่ต่อฐานข้อมูลโดยตรง ทุกอย่างผ่าน `/api`
- คำสั่งของลูกค้าต้องรันผ่าน `asCustomer()` ใน [db/connect.ts](../db/connect.ts) แล้วฐานข้อมูลจะให้เห็นและแก้ได้เฉพาะข้อมูลของลูกค้าคนนั้น แม้โค้ดจะลืมกรอง กฎทั้งหมดอยู่ใน [0002_customer_access.sql](../db/migrations/0002_customer_access.sql)
- Login, หน้าของ Admin และ EA ใช้การเชื่อมต่อของเจ้าของฐานข้อมูล ซึ่งข้ามกฎนี้ API จึงต้องตรวจสิทธิ์เอง
- รหัสผ่านเข้าเว็บเก็บเป็นค่าแฮชที่ย้อนกลับไม่ได้ ([db/password.ts](../db/password.ts))
- Private key ของ Exness เก็บแบบเข้ารหัส AES-256-GCM ลูกค้าใส่ใหม่ได้แต่อ่านกลับไม่ได้ ([server/secrets.ts](../server/secrets.ts))

## กติกาสำหรับ API

1. ลงทะเบียนลูกค้าต้องสร้างแถวใน `notification_settings` ให้ด้วย ส่วนการเพิ่มบัญชีเทรดต้องสร้างแถวใน `broker_connections` และสร้าง `ea_settings` ตามข้อ 4 ถ้าลูกค้ามีสิทธิ์ Plan อยู่แล้ว (`followGrants()` ทำให้) เพราะลูกค้าแก้แถวเหล่านี้ได้แต่สร้างเองไม่ได้ ดูตัวอย่างใน [server/exness-accounts.ts](../server/exness-accounts.ts)
2. `master_plan_versions` แก้ไม่ได้ กดบันทึกใน Cockpit คือเพิ่มแถวใหม่ แถวที่ `revision` สูงสุดคือค่าที่ใช้จริง แล้วปรับ `ea_settings` ของบัญชีที่ใช้แผนนั้นโดยไม่มี Plan ส่วนตัวให้เป็นค่าใหม่ด้วย
3. ลบ Plan คือใส่ `archived_at` แล้วลบสิทธิ์ ค่าเริ่มต้นของแพ็กเกจ และ Plan ส่วนตัวที่อ้างอิงแผนนั้น ตัวแผนต้องอยู่ต่อเพราะประวัติยังอ้างถึง
4. `ea_settings` มีแถวเมื่อลูกค้ามีสิทธิ์อย่างน้อยหนึ่งแผน ได้แผนแรกให้สร้างแถวด้วยค่าของแผนนั้น เสียแผนที่ใช้อยู่ให้เปลี่ยนเป็นแผนแรกที่ยังมีสิทธิ์ ไม่เหลือแผนให้หยุดแล้วลบแถว
5. บัญชีมี `ea_settings.status` เป็น `running` ได้เมื่อเจ้าของยังใช้งานได้ มีสิทธิ์ใน Plan นั้น และมีกุญแจ Exness อะไรที่ทำให้ข้อใดข้อหนึ่งหายไปต้องหยุด Plan ด้วย (`stopped` ใน [server/ea-settings.ts](../server/ea-settings.ts)) ส่วน Plan ที่หยุดเองเพราะตลาดปิดยังมีค่าเป็น `running` อยู่ จึงต้องดูเวลาปิดจาก `hoursOf()` ใน [marketHours.ts](../src/data/marketHours.ts) ด้วยเสมอ ตาราง `ea_commands` ยังไม่มีโปรแกรมไหนมารับคำสั่ง
6. ระงับลูกค้า เปลี่ยนรหัสผ่าน หรือตั้งรหัสชั่วคราว ต้องลบ `sessions` ของคนนั้นด้วย
7. ฐานข้อมูลไม่รับค่า Risk Guard ที่เกินแถบเลื่อนบนหน้าจอ ทั้งค่าที่ปรับอยู่ Plan ส่วนตัว และชุดที่ส่งให้ EA ถ้าขยายช่วงบนจอต้องแก้ `riskGuardLimits` ใน schema ด้วย
8. ใน `asCustomer()` ต้องระบุคอลัมน์เมื่ออ่าน `users`, `customers` และ `broker_connections` เพราะมีคอลัมน์ที่ลูกค้าอ่านไม่ได้
9. ย้ายบัญชีเทรดไปโบรกเกอร์อื่น ต้องล้างสถานะการเชื่อมต่อและรหัสผ่านใน `broker_connections` เพราะเป็นของโบรกเกอร์เดิม ส่วนบัญชี Exness ที่ใช้ API Key ย้ายไม่ได้
10. การแก้ Plan และสิทธิ์ Plan ทำทีละรายการผ่าน `changePlans()` ใน [server/ea-settings.ts](../server/ea-settings.ts) เพื่อให้แต่ละรายการเห็นผลของรายการก่อนหน้า

## Production และ Preview

| ฐานข้อมูลบน Neon | ใช้กับ | ข้อมูลข้างใน |
|---|---|---|
| `eabym-db-production` | Production | ข้อมูลจริงเท่านั้น |
| `eabym-db-preview` | Preview ทุก branch และเครื่องนักพัฒนา | ข้อมูลตัวอย่างจากต้นแบบ อีเมลเป็น `customer1@example.com` เป็นต้น |

- ทุกครั้งที่ Vercel build เว็บผ่าน จะรัน migration กับฐานข้อมูลของ environment นั้นต่อทันที ถ้าไม่ผ่าน deployment นั้นไม่ขึ้น และเว็บเดิมทำงานต่อ
- เปิด `/api/health` ของ deployment ใดก็ได้เพื่อดูว่าต่อกับฐานข้อมูลไหน
- ข้อมูลตัวอย่างลงฐานข้อมูล Production ไม่ได้ สคริปต์ตรวจป้ายที่ติดไว้กับฐานข้อมูลก่อนเสมอ

### กุญแจเข้ารหัส

`BROKER_SECRETS_KEY` ใน Vercel ใช้เข้ารหัส Private key ของ Exness เป็นค่าสุ่ม 32 ไบต์เขียนแบบ Base64 (`openssl rand -base64 32`) Production ใช้ค่าหนึ่ง ส่วน Preview กับ Development ใช้อีกค่าร่วมกันเพราะใช้ฐานข้อมูลเดียวกัน

- ไม่มีค่านี้ เว็บส่วนอื่นยังใช้ได้ แต่เชื่อมบัญชี Exness ไม่ได้
- เปลี่ยนค่าหรือทำหาย ลูกค้าต้องใส่ Private key ใหม่ ข้อมูลอื่นไม่หาย

## คำสั่ง

ใช้ Node 24.2 ขึ้นไป

```bash
npx vercel link                  # ครั้งแรกครั้งเดียว เลือกโปรเจกต์ eabym
npx vercel env pull .env.local   # รหัสเชื่อมต่อของฐานข้อมูล Preview

npm run db:test                  # ตรวจ migration ข้อมูลตัวอย่าง และสิทธิ์ บนฐานข้อมูลชั่วคราว
npm run api:test                 # ตรวจ API บนฐานข้อมูลชั่วคราว
npm run db:migrate               # ปรับฐานข้อมูล Preview ให้ตรงกับโค้ด
npm run db:seed                  # ล้างข้อมูลใน Preview แล้วใส่ข้อมูลตัวอย่างใหม่
npm run admin:create             # สร้าง Admin หรือตั้งรหัสชั่วคราวให้ Admin บน Production ดู api.md
```

## แก้โครงสร้าง

1. แก้ `db/schema.ts` แล้วรัน `npm run db:generate -- --name=ชื่อไฟล์` จะได้ไฟล์ใหม่ใน `db/migrations`
2. ถ้าเพิ่มตาราง ต้องเขียนกฎสิทธิ์เองในไฟล์จาก `npx drizzle-kit generate --custom --name=ชื่อไฟล์`
3. รัน `npm run db:test`

- ถ้าหน้าเว็บมีข้อมูลใหม่ใน `src/types/trading.ts` การ build จะหยุดที่ `db/database.test.ts` จนกว่าจะเพิ่มที่เก็บในฐานข้อมูล
- ห้ามแก้ไฟล์ migration ที่ merge แล้ว ให้เพิ่มไฟล์ใหม่
- ห้ามเพิ่มแถวที่ใช้ค่า enum ใหม่ใน migration ที่อาจรันพร้อมกับไฟล์ที่เพิ่มค่านั้น เพราะไฟล์ที่ค้างอยู่ทั้งหมดรันใน transaction เดียว และ Postgres ยังไม่ให้ใช้ค่าใหม่ เทสต์จับไม่ได้เพราะเริ่มจากฐานข้อมูลเปล่า
- การลบหรือเปลี่ยนชื่อคอลัมน์ต้องแยกเป็นสองรอบ ขึ้นโค้ดที่เลิกใช้คอลัมน์ก่อนแล้วค่อยลบ เพราะ migration รันก่อนเว็บใหม่ขึ้น และการ rollback บน Vercel ไม่ย้อนฐานข้อมูล รอบแรกต้องเอาคอลัมน์ออกจาก `db/schema.ts` ด้วย เพราะ Drizzle ใส่ทุกคอลัมน์ของตารางตอนเพิ่มแถว และตอนอ่านโดยไม่ระบุคอลัมน์

### migration ถูกข้าม

build จะหยุดพร้อมข้อความ `Skipped ...` เมื่อไฟล์ถูกแก้หลังจากรันไปแล้ว หรือมี branch อื่นรันไฟล์ที่ใหม่กว่าไปก่อน

- ไฟล์ที่ merge แล้ว: คืนค่าเดิม แล้วเขียนส่วนที่แก้เป็นไฟล์ใหม่
- ไฟล์ที่ยังไม่ merge: ลบแล้วสร้างใหม่ด้วย `npm run db:generate` เพื่อให้เป็นไฟล์ล่าสุด
- ถ้าฐานข้อมูล Preview ยังค้างของเก่า ให้ล้างใน SQL Editor ของ `eabym-db-preview` (ห้ามทำกับ Production) แล้วรัน `npm run db:migrate` และ `npm run db:seed`

```sql
DROP SCHEMA public, drizzle CASCADE;
CREATE SCHEMA public;
```

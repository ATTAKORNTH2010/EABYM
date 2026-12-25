import React from 'react';
import { formatDay } from '../../format';
import type { PackageTier } from '../../types/api';

const BOX =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white';

/** After the label of a field that has to be filled in */
export const STAR = <span className="text-rose-500">*</span>;

export const Field: React.FC<
  { label: React.ReactNode; small?: boolean } & React.InputHTMLAttributes<HTMLInputElement>
> = ({ label, small, className = '', ...input }) => (
  <label
    className={`block font-medium ${
      small
        ? 'text-[11px] text-slate-500 dark:text-slate-400'
        : 'text-xs text-slate-600 dark:text-slate-300'
    }`}
  >
    {label}
    <input type="text" {...input} className={`${BOX} ${small ? '' : 'sm:text-sm'} ${className}`} />
  </label>
);

/** '2027-12-20' for 20 December 2026 */
export function inOneYear(): string {
  const day = new Date();
  day.setFullYear(day.getFullYear() + 1);
  return day.toLocaleDateString('en-CA');
}

export const ExpiryField: React.FC<{ value: string; onChange: (day: string) => void }> = ({
  value,
  onChange,
}) => (
  <Field
    label={
      <>
        วันหมดอายุสิทธิ์ {value && <span className="text-slate-400">({formatDay(value)})</span>}
      </>
    }
    type="date"
    required
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
);

type TierName = Pick<PackageTier, 'code' | 'name'>;

export const TierPicker: React.FC<{
  tiers: TierName[];
  picked: string;
  onPick: (tierCode: string) => void;
}> = ({ tiers, picked, onPick }) => (
  <div className="mt-1.5 grid grid-cols-3 gap-2">
    {tiers.map((tier) => (
      <button
        key={tier.code}
        type="button"
        aria-pressed={picked === tier.code}
        onClick={() => onPick(tier.code)}
        className={`rounded-xl border px-1 py-2 text-center text-xs font-semibold transition ${
          picked === tier.code
            ? 'border-indigo-500 bg-indigo-500/[0.12] text-indigo-600 dark:text-indigo-300'
            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/70'
        }`}
      >
        {tier.name}
      </button>
    ))}
  </div>
);

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  tierCode: string;
  lineHandle: string;
  telegramHandle: string;
}

export const noDetails = (tierCode: string): CustomerDetails => ({
  fullName: '',
  email: '',
  phone: '',
  tierCode,
  lineHandle: '',
  telegramHandle: '',
});

/** The same for an Admin who registers a customer and for people who sign up themselves */
export const CustomerFields: React.FC<{
  details: CustomerDetails;
  onChange: (change: Partial<CustomerDetails>) => void;
  tiers: TierName[];
  tierLabel: string;
  /** Next to the phone number */
  children?: React.ReactNode;
}> = ({ details, onChange, tiers, tierLabel, children }) => (
  <>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field
        label={<>ชื่อ-นามสกุล {STAR}</>}
        required
        maxLength={120}
        value={details.fullName}
        onChange={(e) => onChange({ fullName: e.target.value })}
        placeholder="เช่น ธนพล วัฒนากูล"
      />
      <Field
        label={<>อีเมล (ใช้เข้าสู่ระบบ) {STAR}</>}
        type="email"
        required
        maxLength={254}
        value={details.email}
        onChange={(e) => onChange({ email: e.target.value })}
        placeholder="customer@example.com"
      />
      <div className={children ? '' : 'sm:col-span-2'}>
        <Field
          label="เบอร์โทรศัพท์"
          type="tel"
          maxLength={40}
          value={details.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          placeholder="089-xxx-xxxx"
          className="font-mono-num"
        />
      </div>
      {children}
    </div>

    <div>
      <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tierLabel}</p>
      <TierPicker
        tiers={tiers}
        picked={details.tierCode}
        onPick={(tierCode) => onChange({ tierCode })}
      />
    </div>

    <div className="grid grid-cols-2 gap-3">
      <Field
        label="LINE ID (แจ้งเตือน)"
        small
        maxLength={80}
        value={details.lineHandle}
        onChange={(e) => onChange({ lineHandle: e.target.value })}
        placeholder="@line_user"
      />
      <Field
        label="Telegram Handle"
        small
        maxLength={80}
        value={details.telegramHandle}
        onChange={(e) => onChange({ telegramHandle: e.target.value })}
        placeholder="@tg_user"
      />
    </div>
  </>
);

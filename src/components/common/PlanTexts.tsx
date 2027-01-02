import React from 'react';
import type { CustomerPlan } from '../../types/api';

/** What a plan does, and the market it is for. Spans, so that it can stand inside a label. */
export const PlanTexts: React.FC<Pick<CustomerPlan, 'description' | 'situation'>> = ({
  description,
  situation,
}) => (
  <>
    {[
      { title: 'คำจำกัดความ', text: description },
      { title: 'สถานการณ์ที่ใช้', text: situation },
    ].map(
      ({ title, text }) =>
        text && (
          <span key={title} className="block">
            <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {title}
            </span>
            <span className="mt-0.5 block leading-relaxed break-words whitespace-pre-line">
              {text}
            </span>
          </span>
        )
    )}
  </>
);

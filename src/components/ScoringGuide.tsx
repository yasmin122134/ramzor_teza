import { ChevronRight } from 'lucide-react'
import { FLAG_MESSAGES } from '../lib/scoring.ts'
import { LIGHT_TONE } from './TrafficLight.tsx'

export function ScoringGuide({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-11 items-center gap-1 rounded-xl px-1 text-sm font-medium text-teal-800"
      >
        <ChevronRight className="size-4" aria-hidden="true" />
        חזרה להגדרות
      </button>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">איך מחושב הציון היומי?</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          הציון היומי הוא בין <bdi dir="ltr">0</bdi> ל־<bdi dir="ltr">10</bdi>. הוא מורכב מארבעה חלקים. יום שנשמר בבוקר, בלי ביצוע, דרייב או איזון, מחכה לסיכום ועדיין בלי ציון.
        </p>
        <ul className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
          <li>
            <span className="font-medium text-ink">ביצוע היעד היומי, עד </span>
            <bdi dir="ltr">3</bdi>
            <span>
              {' '}
              נקודות. זה רוב ניקוד התפוקה. הוא בודק שהמשימה שהגדרת להיום באמת התקדמה: 0 לא זז, 1 התקדמות חלקית, 2 התקדמות משמעותית, 3 היעד הושלם.
            </span>
          </li>
          <li>
            <span className="font-medium text-ink">דרייב מחקרי והרחבת אופקים, עד </span>
            <bdi dir="ltr">1</bdi>
            <span>
              {' '}
              נקודה. תוספת על סקרנות: 0 רק המשימות שעל השולחן, 0.5 שאלות מעבר לרשימה, 1 הבנה של הלמה ושל התמונה הרחבה.
            </span>
          </li>
          <li>
            <span className="font-medium text-ink">איכות השעות, עד </span>
            <bdi dir="ltr">4</bdi>
            <span>
              {' '}
              נקודות. מחושבת לבד מהיחס בין זמן אפקטיבי לזמן נבז לא טוב. יום קצר וממוקד של 3.5 שעות נקיות ומעלה, כשהן לפחות 85% מהאפקטיבי ומהנבז הלא טוב יחד, מקבל את כל 4 הנקודות. אין בונוס על מריחת שעות מול המסך.
            </span>
          </li>
          <li>
            <span className="font-medium text-ink">קיימות ואיזון, עד </span>
            <bdi dir="ltr">2</bdi>
            <span>
              {' '}
              נקודות. 0 יום מרוח מול המסך, 1 הפסקה או התרעננות, 2 אימון. זה שומר על קצב שאפשר להחזיק לאורך הסמסטר. שעות השינה לא נכנסות לכאן.
            </span>
          </li>
        </ul>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">צבע היום</h3>
        <ul className="mt-3 space-y-2">
          <LightRow tone="green" range="8–10" text="יום חזק." />
          <LightRow tone="yellow" range="5–7.5" text="יום בינוני." />
          <LightRow tone="red" range="0–4.5" text="יום חלש." />
        </ul>
        <p className="mt-3 text-sm leading-6 text-stone-600">יום ללא תזה, ויום שעוד ממתין לסיכום, נשארים בלי צבע.</p>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">מה לא משנה את הציון היומי</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          יעד, מיקום וחברה לא מוסיפים ולא מורידים נקודות. גם שעות השינה לא משנות את הציון היומי. שינה קצרה יכולה להציג דגל על השבוע, בלי לשנות את הצבע. התמהיל לא משנה את הציון היומי, אבל תמהיל בלי יצירה וכתיבה יכול להציג דגל כזה.
        </p>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">איך השעות השבועיות משפיעות?</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          אי אפשר לקבל שבוע ירוק מיום אחד מוצלח של שלוש שעות. גם שבוע ארוך ומרוח, בלי תפוקה, לא נצבע בירוק. נכנסים רק ימי תזה שכבר יש להם ציון יומי.
        </p>
        <p className="mt-3 text-sm leading-6 text-stone-700">
          קודם מחשבים את ממוצע האיכות היומי. אחר כך מכפילים אותו במקדם התמדה:
        </p>
        <ul className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
          <li>
            <span className="font-medium text-ink">40% בסיס קבוע. </span>
            הם נשארים על איכות העבודה שעשית, גם בשבוע עמוס.
          </li>
          <li>
            <span className="font-medium text-ink">60% לפי עמידה ביעד השעות. </span>
            ככל שמתקרבים ל־100% מהשעות שתכננת לשבץ, הציון השבועי מתקרב לממוצע היומי המלא. החישוב נעצר ב־100%. שעות מעבר ליעד לא מוסיפות נקודות, כדי לא לעודד שחיקה.
          </li>
        </ul>
        <p className="mt-3 rounded-xl bg-stone-50 px-3 py-3 text-sm leading-6 text-ink">
          <bdi dir="ltr">ממוצע איכות יומי × (0.4 + 0.6 × אחוז העמידה ביעד)</bdi>
        </p>
        <p className="mt-3 text-sm leading-6 text-stone-700">
          אחוז העמידה הוא סך השעות ששובצו בימי התזה — אפקטיבי, נבז איכותי ונבז לא טוב — חלקי יעד השעות. אם עברת את היעד, האחוז שבנוסחה נשאר 100%.
        </p>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">מתי מקבלים כל צבע בשבוע?</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          הצבע נקבע לפי הציון המשוקלל ולפי אחוז השעות מהיעד. שבוע בלי ימי תזה עם ציון נשאר אפור: טרם דווח.
        </p>
        <ul className="mt-3 space-y-2">
          <LightRow
            tone="red"
            range="< 70%"
            text="אדום: פחות מ־70% מיעד השעות, או ציון משוקלל מתחת ל־5."
          />
          <LightRow
            tone="green"
            range="≥ 85%"
            text="ירוק: לפחות 85% מיעד השעות, וגם ציון משוקלל 7.5 ומעלה."
          />
          <LightRow
            tone="yellow"
            range="70%–<85%"
            text="צהוב: מ־70% ועד מתחת ל־85% מהשעות, או לפחות 85% כשהציון מ־5 ועד מתחת ל־7.5."
          />
        </ul>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <h3 className="text-base font-semibold text-ink">דגלים על השבוע</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700">
          הדגלים מופיעים על כרטיס השבוע. הם לא משנים את הציון המשוקלל ולא את צבע השבוע.
        </p>
        <ul className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.padding}</p>
            <p>הלו״ז מלא לפחות כמו היעד, והתפוקה הממוצעת (ביצוע ועוד דרייב) מתחת ל־2.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.passive}</p>
            <p>לפחות שלושה ימי תזה, ופחות מ־30% מהזמן האפקטיבי הוא פיתוח או כתיבה.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.burnout}</p>
            <p>לפחות שני ימי תזה, ובכולם האיזון הוא 0.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.bottleneck}</p>
            <p>לפחות שני ימים שבהם ביצוע היעד הוא 0.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.tunnel}</p>
            <p>לפחות שלושה ימי תזה, וממוצע הדרייב המחקרי הוא 0.25 או פחות.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.writing}</p>
            <p>שלושה שבועות עם ימי תזה, ובכולם אין כתיבה חדשה.</p>
          </li>
          <li>
            <p className="font-medium text-ink">{FLAG_MESSAGES.sleep}</p>
            <p>שלושה ימי תזה מלאים עם פחות מ־6 שעות שינה.</p>
          </li>
        </ul>
      </section>
    </div>
  )
}

function LightRow({ tone, range, text }: { tone: 'green' | 'yellow' | 'red'; range: string; text: string }) {
  return (
    <li className={`flex items-start gap-3 rounded-xl border px-3 py-2 ${LIGHT_TONE[tone].soft}`}>
      <bdi dir="ltr" className="shrink-0 text-sm font-semibold">
        {range}
      </bdi>
      <span className="text-sm leading-6">{text}</span>
    </li>
  )
}

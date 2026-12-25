import Link from 'next/link'

const points = [
  { title: 'توصيل الطلبات', body: 'داخل العبور والمناطق المجاورة في نفس اليوم.' },
  { title: 'متابعة الطلب', body: 'كل طلب له رقم وحالة تتابعها من حسابك.' },
  { title: 'دعم على واتساب', body: 'ترسل روشتة أو تسأل عن دواء وترد عليك الصيدلية.' },
  { title: 'استلام من الصيدلية', body: 'اطلب واحجز الدواء وتستلمه من الفرع.' },
]

export default function AuthPanel({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="md:w-5/12 bg-green-700 p-10 text-white hidden md:flex flex-col">
      <Link href="/" className="inline-flex items-center gap-3">
        <span className="bg-white w-12 h-12 rounded-xl flex items-center justify-center shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="w-8 h-8 text-green-700"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4.8 11h14.4c0 3.5-3 6.3-7.2 6.3S4.8 14.5 4.8 11z" />
            <path d="M12 17.3v2.2" />
            <path d="M8.4 20.4h7.2" />
            <path d="M16.4 20.2c1.6-1.5 1.2-3.3-.6-4.1-1.7-.8-1.8-2.4-.3-3.4 1.6-1 1.7-2.6.3-3.6-1.1-.8-2.6-.7-3.5.3" />
            <circle cx="12.6" cy="7.2" r="1.15" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <span className="text-lg font-bold leading-tight">صيدلية عبد الكريم</span>
      </Link>

      <div className="mt-12">
        <h2 className="text-3xl font-black leading-tight mb-3">{title}</h2>
        <p className="text-white/85 text-base leading-relaxed">{subtitle}</p>
      </div>

      <ul className="mt-8 space-y-4">
        {points.map((point) => (
          <li key={point.title} className="flex gap-3">
            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-white/70 shrink-0" />
            <div>
              <p className="text-sm font-bold">{point.title}</p>
              <p className="text-xs text-white/75 leading-relaxed">{point.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8 text-xs text-white/70 leading-relaxed">
        <p>يومياً من 9 صباحاً إلى 11 مساءً</p>
        <p>العبور، الشرقية</p>
      </div>
    </div>
  )
}

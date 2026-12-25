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
        <span className="bg-white w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
          <svg viewBox="0 0 24 24" className="w-6 h-6 text-green-700" aria-hidden="true">
            <path d="M4 11h16c0 4.4-3.6 8-8 8s-8-3.6-8-8z" fill="currentColor" />
            <rect
              x="13.4"
              y="2.2"
              width="2.4"
              height="8.6"
              rx="1.2"
              fill="currentColor"
              transform="rotate(20 14.6 6.5)"
            />
            <rect x="4" y="20" width="16" height="1.6" rx="0.8" fill="currentColor" />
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

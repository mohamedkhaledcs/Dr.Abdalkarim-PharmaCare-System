import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-semibold text-gray-400">404</p>
      <h1 className="mt-2 text-xl font-bold text-gray-900">الصفحة غير موجودة</h1>
      <p className="mt-2 text-sm text-gray-500">
        ربما تم نقل الصفحة أو حذفها. يمكنك العودة للرئيسية أو البحث عن الدواء الذي تريده.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-primary/90"
      >
        العودة للرئيسية
      </Link>
    </div>
  )
}

export const categoryLabels: Record<string, string> = {
  'Pain Relief': 'مسكنات وألم',
  Antibiotics: 'مضادات حيوية',
  Vitamins: 'فيتامينات ومكملات',
  Cardiovascular: 'القلب والضغط',
  Respiratory: 'الجهاز التنفسي',
  Diabetes: 'أدوية السكري',
  Digestive: 'الجهاز الهضمي',
  'Skin Care': 'العناية بالبشرة',
  'Baby Care': 'عناية الطفل',
  'Mental Health': 'الصحة النفسية والأعصاب',
  'Bone and Joint': 'العظام والمفاصل',
  'Oncology and Immunity': 'الأورام والمناعة',
  'Women Health': 'صحة المرأة',
  'Men Health': 'صحة الرجل',
  'Eye Care': 'أدوية العيون',
  Dental: 'الأسنان والفم',
  ENT: 'الأنف والأذن والحنجرة',
  Hormones: 'الهرمونات والغدد',
  Antivirals: 'مضادات الفيروسات',
  Antifungals: 'مضادات الفطريات',
  'IV Fluids': 'المحاليل الوريدية',
  Urology: 'الكلى والمسالك البولية',
  Nutrition: 'الأغذية الصحية',
  Imaging: 'صبغات الأشعة',
  Other: 'أخرى',
}

export function categoryLabel(key: string): string {
  return categoryLabels[key] || key
}

export const categoryList: { key: string; label: string }[] = Object.entries(categoryLabels).map(
  ([key, label]) => ({ key, label })
)

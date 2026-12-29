/**
 * How each item in the catalog is sold.
 *
 * The shop sells three ways, and every product belongs to exactly one of them:
 *
 *   normal        ordered, paid for and delivered like anything else.
 *   prescription  ordered online, but the customer attaches a photo of the
 *                 prescription and the pharmacist approves it before it goes out.
 *                 Antibiotics, blood pressure and heart medicine, diabetes,
 *                 hormones, psychiatric medicine and the other chronic
 *                 treatments live here.
 *   in_store      never ordered online. Collected at the pharmacy with the paper
 *                 prescription: the narcotics and the controlled and psychotropic
 *                 substances in restrictedMedicines.ts, the general anaesthetics,
 *                 and the hospital-priced lines the shop keeps off its pages.
 *
 * Two signals decide it, because the catalog carries no prescription column of
 * its own:
 *
 *   - the category, for the categories where a prescription medicine is the norm;
 *   - the active ingredient, for the prescription medicines that sit in a mixed
 *     category (an eye drop for glaucoma is filed under Eye Care, a contraceptive
 *     under Women Health).
 *
 * A counter-free guard runs last. A vitamin, a saline nasal spray or a mouthwash
 * filed under a prescription category is still an ordinary item, and the shop
 * should not ask for a prescription to sell it.
 */
import type { SaleMode } from '@/types'
import { PUBLIC_PRICE_LIMIT } from './publicCatalog'
import { buildPattern, fold, restrictedFamily } from './restrictedMedicines'

export type OrderingTier = 'normal' | 'prescription' | 'in_store'

type ProductLike = {
  name?: string | null
  description?: string | null
  category?: string | null
  price_box?: number | string | null
  sale_mode?: SaleMode | null
  is_active?: boolean
}

/**
 * Categories where nearly every line needs a prescription. The catalog files
 * these by therapeutic area rather than by legal status, so the whole category
 * is treated as prescription medicine and the guard below takes out the few
 * supplements and cosmetics that were filed here by mistake.
 */
const PRESCRIPTION_CATEGORIES: readonly string[] = [
  'Antibiotics',
  'Cardiovascular',
  'Diabetes',
  'Hormones',
  'Oncology and Immunity',
  'Antivirals',
  'Urology',
  'Mental Health',
  'IV Fluids',
  'Imaging',
]

/**
 * What a pharmacy hands over the counter without a prescription. Used only to
 * overrule a category, never to overrule an active ingredient.
 */
const COUNTER_FREE = [
  // supplements and food
  'vitamin',
  'فيتامين',
  'multivit',
  'مالتي فيتامين',
  'supplement',
  'مكمل',
  'probiotic',
  'بروبيوتيك',
  'collagen',
  'كولاجين',
  'omega',
  'اوميجا',
  'zinc',
  'زنك',
  'iron',
  'حديد',
  'calcium',
  'كالسيوم',
  'magnesium',
  'ماغنيسيوم',
  'stevia',
  'ستيفيا',
  'protein',
  'بروتين',
  'herbal',
  'عشب',
  'عشبي',
  'melatonin',
  'ميلاتونين',
  'saw palmetto',
  'ساو بالميتو',
  'lactase',
  'لاكتيز',
  'charcoal',
  'فحم',
  'propolis',
  'بروبوليس',
  'ginseng',
  'جينسينج',
  'spirulina',
  'سبيرولينا',
  'honey',
  'عسل',
  'infant milk',
  'لبن اطفال',
  'diaper',
  'حفاض',
  // things that wash, rub or rinse
  'massage',
  'مساج',
  'lotion',
  'لوشن',
  'shampoo',
  'شامبو',
  'soap',
  'صابون',
  'wash',
  'غسول',
  'moistur',
  'مرطب',
  'sunscreen',
  'واقي شمس',
  'deodorant',
  'مزيل عرق',
  'toothpaste',
  'معجون',
  'mouthwash',
  'مضمضه',
  'nasal spray',
  'سبراي للانف',
  'sea water',
  'ماء البحر',
  'saline',
  'محلول ملحي',
  'serum',
  'سيروم',
  'toner',
  'تونر',
]

type PrescriptionFamily = {
  label: string
  substances: readonly string[]
}

/** The active ingredients that need a prescription wherever they are filed. */
const PRESCRIPTION_FAMILIES: readonly PrescriptionFamily[] = [
  {
    label: 'مضادات حيوية',
    substances: [
      'amoxicillin',
      'اموكسيسيلين',
      'اموكسيسلين',
      'ampicillin',
      'امبيسيلين',
      'azithromycin',
      'ازيثرومايسين',
      'clarithromycin',
      'كلاريثرومايسين',
      'erythromycin',
      'اريثرومايسين',
      'clindamycin',
      'كليندامايسين',
      'metronidazole',
      'ميترونيدازول',
      'ciprofloxacin',
      'سيبروفلوكساسين',
      'levofloxacin',
      'ليفوفلوكساسين',
      'moxifloxacin',
      'موكسيفلوكساسين',
      'ofloxacin',
      'اوفلوكساسين',
      'cefixime',
      'سيفيكسيم',
      'ceftriaxone',
      'سيفترياكسون',
      'cefotaxime',
      'سيفوتاكسيم',
      'cephalexin',
      'سيفاليكسين',
      'cefuroxime',
      'سيفيوروكسيم',
      'cefdinir',
      'cefpodoxime',
      'ceftazidime',
      'cefepime',
      'meropenem',
      'ميروبينيم',
      'imipenem',
      'ertapenem',
      'vancomycin',
      'فانكومايسين',
      'linezolid',
      'لينزوليد',
      'doxycycline',
      'دوكسيسيكلين',
      'tetracycline',
      'تتراسيكلين',
      'minocycline',
      'gentamicin',
      'جنتاميسين',
      'amikacin',
      'اميكاسين',
      'tobramycin',
      'توبرامايسين',
      'rifampicin',
      'ريفامبيسين',
      'isoniazid',
      'ethambutol',
      'pyrazinamide',
      'nitrofurantoin',
      'نيتروفورانتوين',
      'fosfomycin',
      'فوسفوميسين',
      'colistin',
      'كوليستين',
      'tigecycline',
      'teicoplanin',
      'sulfamethoxazole',
      'سلفاميثوكسازول',
      'trimethoprim',
      'تريميثوبريم',
      'penicillin',
      'بنسلين',
      'augmentin',
      'اوجمنتين',
    ],
  },
  {
    label: 'ضغط وقلب',
    substances: [
      'atorvastatin',
      'اتورفاستاتين',
      'rosuvastatin',
      'روسوفاستاتين',
      'simvastatin',
      'سيمفاستاتين',
      'amlodipine',
      'املوديبين',
      'losartan',
      'لوسارتان',
      'valsartan',
      'فالسارتان',
      'ramipril',
      'راميبريل',
      'enalapril',
      'اينالابريل',
      'perindopril',
      'بيريندوبريل',
      'bisoprolol',
      'بيسوبرولول',
      'atenolol',
      'اتينولول',
      'carvedilol',
      'كارفيديلول',
      'nebivolol',
      'نيبيفولول',
      'metoprolol',
      'ميتوبرولول',
      'furosemide',
      'فيورسيميد',
      'spironolactone',
      'سبيرونولاكتون',
      'hydrochlorothiazide',
      'هيدروكلوروثيازيد',
      'clopidogrel',
      'كلوبيدوجريل',
      'warfarin',
      'وارفارين',
      'rivaroxaban',
      'ريفاروكسابان',
      'apixaban',
      'ابيكسابان',
      'digoxin',
      'ديجوكسين',
      'amiodarone',
      'اميودارون',
      'isosorbide',
      'ايزوسوربيد',
      'ivabradine',
      'ايفابرادين',
    ],
  },
  {
    label: 'سكري',
    substances: [
      'metformin',
      'ميتفورمين',
      'insulin',
      'انسولين',
      'glimepiride',
      'جليميبيريد',
      'gliclazide',
      'جليكلازيد',
      'sitagliptin',
      'سيتاجليبتين',
      'empagliflozin',
      'امباجليفلوزين',
      'dapagliflozin',
      'داباجليفلوزين',
      'liraglutide',
      'ليراجلوتيد',
      'semaglutide',
      'سيماجلوتيد',
      'pioglitazone',
      'بيوجليتازون',
      'acarbose',
      'اكاربوز',
    ],
  },
  {
    label: 'هرمونات وغدد',
    substances: [
      'levothyroxine',
      'ليفوثيروكسين',
      'thyroxine',
      'ثيروكسين',
      'carbimazole',
      'كاربيمازول',
      'methimazole',
      'ميثيمازول',
      'propylthiouracil',
      'prednisolone',
      'بريدنيزولون',
      'dexamethasone',
      'ديكساميثازون',
      'methylprednisolone',
      'ميثيل بريدنيزولون',
      'somatropin',
      'سوماتروبين',
      'octreotide',
      'اوكتريوتيد',
      'cabergoline',
      'كابيرجولين',
      'bromocriptine',
      'بروموكريبتين',
      'desmopressin',
      'ديسموبريسين',
      'cinacalcet',
      'سيناكالسيت',
    ],
  },
  {
    label: 'أدوية نفسية وعصبية',
    substances: [
      'sertraline',
      'سيرترالين',
      'fluoxetine',
      'فلوكسيتين',
      'paroxetine',
      'باروكسيتين',
      'escitalopram',
      'ايسيتالوبرام',
      'citalopram',
      'سيتالوبرام',
      'venlafaxine',
      'فينلافاكسين',
      'duloxetine',
      'دولوكسيتين',
      'mirtazapine',
      'ميرتازابين',
      'amitriptyline',
      'اميتريبتيلين',
      'olanzapine',
      'اولانزابين',
      'risperidone',
      'ريسبيريدون',
      'quetiapine',
      'كيتيابين',
      'aripiprazole',
      'اريببرازول',
      'haloperidol',
      'هالوبيريدول',
      'lithium',
      'ليثيوم',
      'levetiracetam',
      'ليفيتيراسيتام',
      'valproate',
      'فالبروات',
      'topiramate',
      'توبيرامات',
      'lamotrigine',
      'لاموتريجين',
      'carbamazepine',
      'كاربامازيبين',
      'gabapentin',
      'جابابنتين',
      'donepezil',
      'دونيبيزيل',
      'memantine',
      'ميمانتين',
      'rivastigmine',
      'ريفاستيجمين',
    ],
  },
  {
    label: 'جهاز تنفسي وربو',
    substances: [
      'montelukast',
      'مونتيلوكاست',
      'salbutamol',
      'سالبوتامول',
      'ventolin',
      'فنتولين',
      'budesonide',
      'بوديسونيد',
      'beclomethasone',
      'بيكلوميثازون',
      'fluticasone',
      'فلوتيكازون',
      'mometasone',
      'موميتازون',
      'formoterol',
      'فورموتيرول',
      'salmeterol',
      'سالمتيرول',
      'ipratropium',
      'ابراتروبيوم',
      'tiotropium',
      'تيوتروبيوم',
      'theophylline',
      'ثيوفيلين',
      'aminophylline',
      'امينوفيلين',
      'omalizumab',
      'اوماليزوماب',
    ],
  },
  {
    label: 'جهاز هضمي',
    substances: [
      'mebeverine',
      'ميبيفيرين',
      'rabeprazole',
      'رابيبرازول',
      'esomeprazole',
      'ايزوميبرازول',
      'pantoprazole',
      'بانتوبرازول',
      'domperidone',
      'دومبيريدون',
      'ondansetron',
      'اوندانسيترون',
      'metoclopramide',
      'ميتوكلوبراميد',
      'ursodeoxycholic',
      'اورسوديوكسيكوليك',
      'mesalazine',
      'ميسالازين',
      'sulfasalazine',
      'سلفاسالازين',
      'azathioprine',
      'ازاثيوبرين',
      'infliximab',
      'اداليموماب',
    ],
  },
  {
    label: 'مسكنات قوية',
    substances: [
      'etoricoxib',
      'ايتوريكوكسيب',
      'celecoxib',
      'سيليكوكسيب',
      'ketorolac',
      'كيتورولاك',
      'meloxicam',
      'ميلوكسيكام',
      'piroxicam',
      'بيروكسيكام',
      'tenoxicam',
      'تينوكسيكام',
      'lornoxicam',
      'لورنوكسيكام',
      'tapentadol',
      'تابنتادول',
      'sumatriptan',
      'سوماتريبتان',
    ],
  },
  {
    label: 'أدوية العيون',
    substances: [
      'timolol',
      'تيمولول',
      'latanoprost',
      'لاتانوبروست',
      'travoprost',
      'ترافوبروست',
      'bimatoprost',
      'بيماتوبروست',
      'dorzolamide',
      'دورزولاميد',
      'brinzolamide',
      'برينزولاميد',
      'brimonidine',
      'بريمونيدين',
      'atropine',
      'اتروبين',
      'cyclopentolate',
      'سيكلوبنتولات',
      'tropicamide',
      'تروبيكاميد',
      'pilocarpine',
      'بيلوكاربين',
      'chloramphenicol',
      'كلورامفينيكول',
      'fluorometholone',
      'فلوروميثولون',
      'nepafenac',
      'نيبافيناك',
    ],
  },
  {
    label: 'نساء وتنظيم أسرة',
    substances: [
      'dydrogesterone',
      'ديدروجيسترون',
      'progesterone',
      'بروجستيرون',
      'estradiol',
      'استراديول',
      'tibolone',
      'تيبولون',
      'clomiphene',
      'كلوميفين',
      'letrozole',
      'ليتروزول',
      'misoprostol',
      'ميزوبروستول',
      'gonadotropin',
      'جونادوتروبين',
      'chorionic',
      'كوريومون',
      'كوريونيك',
      'methylergometrine',
      'ميثيل ارجومترين',
      'norethisterone',
      'نوريثيسترون',
      'levonorgestrel',
      'ليفونورجستريل',
      'ethinylestradiol',
      'ايثينيل استراديول',
      'drospirenone',
      'دروسبيرينون',
      'contraceptive',
      'وسائل منع الحمل',
      'microgynon',
      'مارفيلون',
      'ياسمين',
      'جينيرا',
      'سيلست',
      'فيموجيسال',
      'جيسترانيل',
    ],
  },
  {
    label: 'صحة الرجل',
    substances: [
      'tadalafil',
      'تادالافيل',
      'sildenafil',
      'سيلدينافيل',
      'vardenafil',
      'فاردينافيل',
      'dutasteride',
      'دوتاستيريد',
      'finasteride',
      'فيناستيريد',
      'testosterone',
      'تستوستيرون',
      'alprostadil',
      'البروستاديل',
      'tamsulosin',
      'تامسولوسين',
      'silodosin',
      'سيلودوسين',
      'solifenacin',
      'سوليفيناسين',
      'oxybutynin',
      'اوكسي بوتينين',
      'mirabegron',
      'ميرابيجרון',
      'tolterodine',
      'تولترودين',
    ],
  },
  {
    label: 'مضادات فطريات جهازية',
    substances: [
      'itraconazole',
      'ايتراكونازول',
      'fluconazole',
      'فلوكونازول',
      'voriconazole',
      'فوريكونازول',
      'posaconazole',
      'بوساكونازول',
      'terbinafine',
      'تيربينافين',
      'griseofulvin',
      'جريزيوفولفين',
    ],
  },
  {
    label: 'عظام ومفاصل ومناعة',
    substances: [
      'alendronate',
      'اليندرونات',
      'risedronate',
      'ريزيدرونات',
      'zoledronic',
      'زوليدرونيك',
      'denosumab',
      'دينوسوماب',
      'teriparatide',
      'تيريباراتيد',
      'colchicine',
      'كولشيسين',
      'allopurinol',
      'الويبورينول',
      'febuxostat',
      'فيبوكسوستات',
      'methotrexate',
      'ميثوتريكسات',
      'leflunomide',
      'ليفلونوميد',
      'hydroxychloroquine',
      'هيدروكسي كلوروكين',
      'etanercept',
      'ايتانرسبت',
      'tofacitinib',
      'توفاسيتينيب',
      'rituximab',
      'ريتوكسيماب',
      'cyclosporine',
      'سيكلوسبورين',
      'tacrolimus',
      'تاكروليمس',
    ],
  },
]

const PRESCRIPTION_PATTERNS = PRESCRIPTION_FAMILIES.map((family) => ({
  label: family.label,
  pattern: buildPattern(family.substances),
}))

const COUNTER_FREE_PATTERN = buildPattern(COUNTER_FREE)

function categoryOf(product: ProductLike): string {
  return (product.category ?? '').trim().toLowerCase()
}

/** The prescription family a product's active ingredient belongs to, if any. */
export function prescriptionFamily(product: ProductLike | null | undefined): string | null {
  if (!product) return null
  const name = fold(product.name ?? '')
  const description = fold(product.description ?? '')
  for (const entry of PRESCRIPTION_PATTERNS) {
    if (entry.pattern && entry.pattern.test(name)) return entry.label
  }
  for (const entry of PRESCRIPTION_PATTERNS) {
    if (entry.pattern && entry.pattern.test(description)) return entry.label
  }
  return null
}

function filedUnderPrescriptionCategory(product: ProductLike): boolean {
  const category = categoryOf(product)
  return PRESCRIPTION_CATEGORIES.some((name) => name.toLowerCase() === category)
}

function isCounterFree(product: ProductLike): boolean {
  const text = fold(`${product.name ?? ''} ${product.description ?? ''}`)
  return COUNTER_FREE_PATTERN !== null && COUNTER_FREE_PATTERN.test(text)
}

/** Which way this item is sold. */
export function orderingTier(product: ProductLike | null | undefined): OrderingTier {
  if (!product) return 'normal'

  // The hospital-priced lines are not shipped, whatever they contain.
  if (Number(product.price_box ?? 0) >= PUBLIC_PRICE_LIMIT) return 'in_store'

  // The controlled medicines keep the rule they already had. This one is not
  // overridable: a narcotic or a psychotropic is dispensed at the counter by law,
  // so a setting in the dashboard can never make one orderable online.
  if (restrictedFamily(product) !== null) return 'in_store'

  // Otherwise the pharmacy's own word decides, wherever it has set one.
  if (product.sale_mode === 'normal') return 'normal'
  if (product.sale_mode === 'prescription') return 'prescription'
  if (product.sale_mode === 'schedule') return 'in_store'

  if (prescriptionFamily(product) !== null) return 'prescription'

  if (filedUnderPrescriptionCategory(product) && !isCounterFree(product)) return 'prescription'

  return 'normal'
}

/** Why an item is sold the way it is, in the words the pharmacist would use. */
export function tierReason(product: ProductLike | null | undefined): string | null {
  if (!product) return null
  const family = restrictedFamily(product)
  if (family) return family
  return prescriptionFamily(product)
}

export const TIER_LABEL: Record<OrderingTier, string> = {
  normal: '',
  prescription: 'بوصفة طبية',
  in_store: 'بوصفة طبية · من الصيدلية',
}

/** What the dashboard calls each way of dispensing, in the pharmacist's words. */
export const SALE_MODE_OPTIONS: { value: SaleMode | ''; label: string; note: string }[] = [
  {
    value: '',
    label: 'تلقائي (حسب التصنيف والمادة الفعالة)',
    note: 'الصيدلية مش محددة حاجة، والنظام بيحدد النوع من التصنيف.',
  },
  { value: 'normal', label: 'طلب عادي', note: 'يتطلب أونلاين ويتوصل زي أي حاجة.' },
  {
    value: 'prescription',
    label: 'روشتة',
    note: 'يتطلب أونلاين بصورة الروشتة، والصيدلي يراجعها قبل التوصيل.',
  },
  {
    value: 'schedule',
    label: 'جدول (من الصيدلية بوصفة)',
    note: 'بيتعرض في الموقع للتعريف بس، ومش بيتطلب أونلاين: يتصرف من داخل الصيدلية بوصفة.',
  },
]

/** True unless the pharmacy has taken the item off its shelves. */
export function isAvailable(product: ProductLike | null | undefined): boolean {
  return product?.is_active !== false
}

export const TIER_NOTE: Record<OrderingTier, string> = {
  normal: '',
  prescription:
    'اطلبه أونلاين وارفع صورة الوصفة مع الطلب، والصيدلي يراجعها قبل التوصيل.',
  in_store:
    'يُصرف من داخل الصيدلية بوصفة طبية، ومش متاح للطلب أونلاين. تعال بالوصفة أو كلمنا.',
}

/** True when the order has to carry a photo of a prescription. */
export function needsPrescription(
  product: ProductLike | null | undefined
): boolean {
  return orderingTier(product) === 'prescription'
}

/** True when an item may not be ordered online at all. */
export function isInStoreOnly(product: ProductLike | null | undefined): boolean {
  return orderingTier(product) === 'in_store'
}

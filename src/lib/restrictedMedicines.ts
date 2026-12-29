/**
 * The medicines this shop cannot sell online.
 *
 * Source: the schedules attached to Law 182 of 1960 on combating narcotics and
 * regulating their use and trade, as replaced by Minister of Health Decree 44 of
 * 2026 (Official Gazette, issue 39 bis (c), 17 February 2026, published by the
 * Egyptian Drug Authority). The decree keeps the narcotics and the strictly
 * controlled psychotropics under control: opium, morphine and its salts, codeine
 * and its derivatives, heroin, cocaine, cannabis and its preparations, the
 * amfetamines and methamphetamine, methylphenidate, and the strictly restricted
 * benzodiazepines, plus any pharmaceutical preparation that contains them.
 * Two national additions matter for a retail catalog: tramadol was added to
 * Schedule 1, section 2 by Decree 125 of 2012, and pregabalin, its salts and its
 * preparations were added to Schedule 3, paragraph (d) by Decree 475 of 2019.
 * The substance names below are the ones carried by the international lists the
 * Egyptian schedules implement: the INCB Yellow List of narcotic drugs under
 * international control (64th edition, July 2025) and the INCB Green List of
 * psychotropic substances under international control (2026 edition). General
 * anesthetics are here because they are operating theatre drugs, not something a
 * pharmacy hands over a counter for home use.
 *
 * A medicine named here stays in the catalog, stays searchable, and is dispensed
 * at the counter with a prescription. It simply cannot go into an online order.
 * Everything else in the catalog is an ordinary item and can be ordered online:
 * the list is deliberately short, because a shop that blocks almost everything
 * sells nothing.
 *
 * Two ways to name a medicine:
 *   substances  the international non-proprietary name. Matched against the
 *               product name and its English description.
 *   brands      an Egyptian trade name. Matched against the product name only,
 *               because a description also carries the manufacturer, and one
 *               manufacturer here is called Xanax Pharma.
 *
 * To restrict one more medicine, add its substance or its trade name to the
 * family it belongs to.
 */

type RestrictedFamily = {
  /** How the family reads on a prescription. */
  label: string
  substances: readonly string[]
  brands: readonly string[]
}

const FAMILIES: readonly RestrictedFamily[] = [
  {
    label: 'مخدرات: أفيونات ومورفين وكودايين',
    substances: [
      'opium',
      'افيون',
      'morphine',
      'مورفين',
      'codeine',
      'كودايين',
      'كوديين',
      'dihydrocodeine',
      'ethylmorphine',
      'هيدروكودون',
      'hydrocodone',
      'oxycodone',
      'اوكسيكودون',
      'hydromorphone',
      'oxymorphone',
      'fentanyl',
      'فينتانيل',
      'alfentanil',
      'sufentanil',
      'remifentanil',
      'pethidine',
      'بيتيدين',
      'methadone',
      'ميثادون',
      'buprenorphine',
      'بيوبرينورفين',
      'dextropropoxyphene',
      'ديكستروبروبوكسيفين',
      'tilidine',
      'heroin',
      'هيروين',
      'cocaine',
      'كوكايين',
      'cannabis',
      'كانابيس',
      'حشيش',
      'dronabinol',
      'nabilone',
    ],
    brands: ['solpadeine', 'سولبادين'],
  },
  {
    label: 'ترامادول',
    substances: ['tramadol', 'ترامادول'],
    brands: ['tramal', 'ترامال', 'contramal', 'كونترامال', 'zaldiar', 'زالديار', 'octotramadol', 'اوكتوترامادول'],
  },
  {
    label: 'تابنتادول',
    substances: ['tapentadol', 'تابنتادول'],
    brands: [],
  },
  {
    label: 'مهدئات ومنومات: بنزوديازيبينات وباربيتورات',
    substances: [
      'alprazolam',
      'البرازولام',
      'bromazepam',
      'برومازيبام',
      'chlordiazepoxide',
      'كلورديازيبوكسيد',
      'clobazam',
      'كلوبازام',
      'clonazepam',
      'كلونازيبام',
      'diazepam',
      'ديازيبام',
      'lorazepam',
      'لورازيبام',
      'midazolam',
      'ميدازولام',
      'nitrazepam',
      'نيترازيبام',
      'oxazepam',
      'اوكسازيبام',
      'temazepam',
      'تيمازيبام',
      'triazolam',
      'تريازولام',
      'flunitrazepam',
      'فلونيترازيبام',
      'ketazolam',
      'prazepam',
      'phenobarbital',
      'فينوباربيتال',
      'amobarbital',
      'secobarbital',
      'butalbital',
      'بوتالبيرتال',
      'zolpidem',
      'زولبيديم',
      'zopiclone',
      'زوبيكلون',
      'zaleplon',
      'زاليبلون',
      'meprobamate',
      'glutethimide',
      'methaqualone',
      'ميثاكوالون',
      'carisoprodol',
      'كاريسوبرودول',
    ],
    brands: [
      'xanax',
      'زاناكس',
      'valium',
      'فاليوم',
      'فاليام',
      'lexotanil',
      'ليكسوتانيل',
      'frisium',
      'فريزيوم',
      'rivotril',
      'ريفوتريل',
      'ativan',
      'دورميكوم',
      'دورميكم',
      'dormicum',
      'halcion',
      'هالسيون',
      'stilnox',
      'ستيلنوكس',
      'gardenal',
      'جاردينال',
      'luminal',
      'لومينال',
    ],
  },
  {
    label: 'منشطات: ميثيل فينيدات وأمفيتامين',
    substances: [
      'methylphenidate',
      'ميثيل فينيدات',
      'ميثيلفينيدات',
      'amfetamine',
      'amphetamine',
      'امفيتامين',
      'methamphetamine',
      'ميثامفيتامين',
      'dexamfetamine',
      'lisdexamfetamine',
    ],
    brands: ['concerta', 'كونسيرتا', 'ritalin', 'ريتالين'],
  },
  {
    label: 'بريجابالين',
    substances: ['pregabalin', 'بريجابالين', 'بريجابلين'],
    brands: ['lyrica', 'ليريكا', 'lyrolin', 'ليرولين'],
  },
  {
    label: 'تخدير كلي',
    substances: [
      'ketamine',
      'كيتامين',
      'propofol',
      'بروبوفول',
      'thiopental',
      'thiopentone',
      'ثيوبنتال',
      'sevoflurane',
      'سيفوفلوران',
      'isoflurane',
      'ايزوفلوران',
      'desflurane',
      'ديسفلوران',
      'nitrous oxide',
      'اكسيد النيتروز',
    ],
    brands: ['ketalar', 'كيتالار', 'diprivan', 'ديبرفان', 'sevorane'],
  },
]

/**
 * Arabic is written with optional diacritics and with letters people type
 * interchangeably, so the product text and the needles are folded before they
 * are compared. Folding also turns punctuation into spaces, which is what makes
 * "apo-lorazepam" and "apo lorazepam" the same.
 */
function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^a-z0-9\u0621-\u06ff]+/g, ' ')
    .trim()
}

/**
 * A whole-word pattern, so a cleanser called Heroinera is not heroin and
 * dorzolamide eye drops are not midazolam. The optional "ال" catches the Arabic
 * definite article people put in front of a medicine name.
 */
function buildPattern(needles: readonly string[]): RegExp | null {
  if (needles.length === 0) return null
  const escaped = needles.map((needle) => fold(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(
    `(?:^|[^a-z0-9\\u0621-\\u06ff])(?:ال)?(?:${escaped.join('|')})(?![a-z0-9\\u0621-\\u06ff])`
  )
}

const SUBSTANCE_PATTERNS = FAMILIES.map((family) => ({
  label: family.label,
  pattern: buildPattern(family.substances),
}))

const BRAND_PATTERNS = FAMILIES.map((family) => ({
  label: family.label,
  pattern: buildPattern(family.brands),
}))

function firstMatch(
  text: string,
  patterns: { label: string; pattern: RegExp | null }[]
): string | null {
  for (const entry of patterns) {
    if (entry.pattern && entry.pattern.test(text)) return entry.label
  }
  return null
}

/** The restricted family this product belongs to, or null when it is an ordinary item. */
export function restrictedFamily(
  product: { name?: string | null; description?: string | null } | null | undefined
): string | null {
  if (!product) return null

  const name = fold(product.name ?? '')
  const description = fold(product.description ?? '')
  if (!name && !description) return null

  return (
    firstMatch(name, BRAND_PATTERNS) ??
    firstMatch(name, SUBSTANCE_PATTERNS) ??
    firstMatch(description, SUBSTANCE_PATTERNS)
  )
}

/** True for the medicines a prescription has to cover before the pharmacy hands them over. */
export function isRestrictedMedicine(
  product: { name?: string | null; description?: string | null } | null | undefined
): boolean {
  return restrictedFamily(product) !== null
}

/**
 * True when a product may be put in an online order. Everything the shop lists is
 * orderable except the medicines above, which are dispensed at the counter.
 */
export function isOrderableOnline(
  product: { name?: string | null; description?: string | null } | null | undefined
): boolean {
  return !isRestrictedMedicine(product)
}

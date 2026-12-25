// The pharmacy's own WhatsApp number, in international form without a plus,
// for example 201234567890. Customer orders go to this number.
//
// It is not invented here: the value comes from NEXT_PUBLIC_PHARMACY_WHATSAPP.
// When it is missing the WhatsApp option is hidden and customers order through
// the system instead, so an order can never land on the wrong phone.
export const PHARMACY_WHATSAPP = (process.env.NEXT_PUBLIC_PHARMACY_WHATSAPP ?? '').replace(
  /\D/g,
  ''
)

export const hasPharmacyWhatsApp = /^[0-9]{10,15}$/.test(PHARMACY_WHATSAPP)

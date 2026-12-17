// The client page's tabs and Wedding sections, shared with the admin uploader
// so both always agree on where an item goes.

// An item's "category" text is matched loosely: "wedding", "Brand",
// "social media" all land in the right tab.
export const TABS = [
  ['Wedding', 'wed'], ['Brands', 'brand'], ['Social', 'soc'],
  ['Events', 'event'], ['Campaigns', 'camp'], ['Collaborations', 'colla'],
]

// Sections inside the Wedding page: [label, pattern, word written by the uploader].
export const WEDDING = [
  ['Wedding card design', /card/, 'Cards'], ['Digital invitations', /invit|digital/, 'Invitations'],
  ['Venue design & decor', /venue|vanue|vanew|decor/, 'Venue'], ['Banners & hoardings', /banner|hoard|hodd/, 'Banners'],
  ['Games & activity cards', /game|activit|acitiv/, 'Games'], ['Reels', /reel/, 'Reels'],
  ['After movies', /after/, 'After movies'], ['Cinematic wedding highlights', /highlight|cin[ei]mat/, 'Highlights'],
]
// "activity cards" must not land under wedding cards, so Games is tried first.
const MATCH_ORDER = [4, 1, 2, 3, 6, 7, 5, 0]

export const catsOf = (p) => String(p.category || '').split(',').map((c) => c.trim()).filter(Boolean)
export const inTab = (p, key) => catsOf(p).some((c) => c.toLowerCase().startsWith(key))
export function weddingSection(p) {
  const words = catsOf(p).map((c) => c.toLowerCase()).filter((c) => c !== 'wedding')
  const i = MATCH_ORDER.find((n) => words.some((c) => WEDDING[n][1].test(c)))
  return i === undefined ? 'More' : WEDDING[i][0]
}

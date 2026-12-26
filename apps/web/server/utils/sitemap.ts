type Locale = 'zh-CN' | 'en'
type ReadPublic = (path: string, locale: Locale) => Promise<any>
type Category = { slug: string; name: string | null; children?: Category[] }

const lists = ['products', 'cases', 'articles'] as const
const sections = ['/', '/products', '/cases', '/articles', '/certificates', '/catalogs', '/contact']
const xmlEntities = {'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;'}
function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, char => xmlEntities[char as keyof typeof xmlEntities])
}

async function listingPaths(kind: string, locale: Locale, read: ReadPublic) {
  const paths: string[] = []
  let totalPages = 1
  for (let page = 1; page <= totalPages; page++) {
    const result = await read(`${kind}?page=${page}&pageSize=100&view=card`, locale)
    if (!Array.isArray(result?.items) || !Number.isSafeInteger(result.totalPages)
      || result.totalPages < 0 || result.totalPages > 10000) {
      throw new Error('Invalid sitemap page')
    }
    for (const item of result.items) {
      if (!item?.slug) throw new Error('Missing sitemap slug')
      paths.push('/' + kind + '/' + encodeURIComponent(item.slug))
    }
    totalPages = result.totalPages
  }
  return paths
}

export async function buildSitemap(origin: string, read: ReadPublic) {
  const urls = new Set<string>()
  for (const locale of ['zh-CN', 'en'] as const) {
    const prefix = locale === 'en' ? '/en' : ''
    const add = (path: string) => urls.add(origin + prefix + path)
    sections.forEach(add)
    const [home, categories] = await Promise.all([read('home', locale), read('categories?view=nav', locale)])
    if (home.cnc?.content) add('/cnc-machining')
    if (home.capabilities?.content) add('/capabilities')
    if (home.about?.content || home.site?.company_profile) add('/about')
    if (home.site?.privacy_policy) add('/privacy')
    function addCategories(items: Category[]) {
      for (const item of items) {
        if (!item.name) continue
        add('/categories/' + encodeURIComponent(item.slug))
        addCategories(item.children || [])
      }
    }
    addCategories(categories)
    // Run up to three independent reads, keeping pages within each list sequential and output order stable.
    const groups = await Promise.all(lists.map(kind => listingPaths(kind, locale, read)))
    for (const paths of groups) paths.forEach(add)
  }
  const entries = Array.from(urls, url => '<url><loc>' + escapeXml(url) + '</loc></url>').join('')
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + entries + '</urlset>'
}

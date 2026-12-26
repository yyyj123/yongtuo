import {buildSitemap} from '../utils/sitemap'

export default defineCachedEventHandler(async event => {
  const config = useRuntimeConfig(event)
  const origin = String(config.public.siteUrl).replace(/\/$/, '')
  try {
    const xml = await buildSitemap(origin, async (path, locale) => {
      const result = await $fetch<any>(config.apiInternal + '/public/' + path, {headers:{'Accept-Language':locale}})
      return result.data
    })
    setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
    return xml
  } catch {
    throw createError({statusCode:503, statusMessage:'Sitemap temporarily unavailable'})
  }
}, {maxAge:300, getKey:() => 'sitemap'})

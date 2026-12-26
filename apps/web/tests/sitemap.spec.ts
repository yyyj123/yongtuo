import {describe, expect, it} from 'vitest'
import {buildSitemap} from '../server/utils/sitemap'

describe('public sitemap', () => {
  it('keeps a stable order, excludes missing translations and reads all pages with limited concurrency', async () => {
    let active = 0, peak = 0
    const xml = await buildSitemap('https://example.test', async (path, locale) => {
      peak = Math.max(peak, ++active)
      await Promise.resolve()
      active--
      if (path === 'home') return locale === 'en' ? {} : {site:{privacy_policy:'available'}}
      if (path === 'categories?view=nav') return [
        {slug:'parts', name:'Parts', children:[{slug:'A&B', name:'A&B'}]},
        {slug:'hidden', name:null}
      ]
      const url = new URL(path, 'https://example.test')
      expect(url.searchParams.get('view')).toBe('card')
      if (url.pathname === '/products') {
        const page = url.searchParams.get('page')
        return {items:[{slug:'product-'+page}, {slug:'shared'}], totalPages:2}
      }
      if (url.pathname === '/cases') return {items:[{slug:'case'}],totalPages:1}
      return {items:[],totalPages:0}
    })
    expect(peak).toBe(3)
    expect(xml).not.toContain('/hidden')
    expect(xml).toContain('/categories/A%26B</loc>')
    expect(xml).toContain('example.test/privacy</loc>')
    expect(xml).not.toContain('example.test/en/privacy</loc>')
    expect(xml.match(/\/products\/shared<\/loc>/g)).toHaveLength(2)
    expect(xml.indexOf('products/product-2')).toBeLessThan(xml.indexOf('cases/case'))
    expect(xml.indexOf('cases/case')).toBeLessThan(xml.indexOf('/en/products/product-1'))
  })

  it.each([null, {items:[]}, {items:[], totalPages:10001}, {items:[{}], totalPages:1}])(
    'rejects a malformed listing instead of publishing a partial sitemap', async invalid => {
      await expect(buildSitemap('https://example.test', async path => {
        if (path === 'home') return {}
        if (path === 'categories?view=nav') return []
        return invalid
      })).rejects.toThrow()
    })
})

import { describe, it, expect } from 'vitest'
import { productListUrl, statusPayload } from './model'
describe('product management', () => {
 it('sends the current page and only the active filters, preserving literal search terms',()=>{
  const url = productListUrl(2, {keyword:' M4 & 5% ',category:'1',status:'DRAFT'})
  expect(url).toBe('/products/page?page=2&pageSize=24&keyword=M4+%26+5%25&categoryId=1&status=DRAFT')
  expect(productListUrl(1,{keyword:'  ',category:'',status:''})).toBe('/products/page?page=1&pageSize=24')
 })
 it('sends a guarded status change without resubmitting stale detail fields',()=>{
  const row={categoryId:7,variants:[{variantCode:'T'}],status:'DRAFT' as const}
  expect(statusPayload(row)).toEqual({categoryId:7,expectedStatus:'DRAFT',status:'PUBLISHED'})
  expect(statusPayload({categoryId:7,status:'PUBLISHED'}).status).toBe('OFFLINE')
 })
})

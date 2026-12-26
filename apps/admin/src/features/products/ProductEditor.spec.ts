import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProductEditor from './ProductEditor.vue'

const get = vi.hoisted(() => vi.fn())
vi.mock('../auth/client', () => ({api:{get}}))
vi.mock('../../shared/confirm', () => ({confirmAction:async () => true}))

async function editor() {
  const router = createRouter({history:createMemoryHistory(), routes:[
    {path:'/products/:id', component:ProductEditor}
  ]})
  await router.push('/products/1')
  const wrapper = mount({template:'<RouterView/>'}, {global:{plugins:[router], stubs:{
    ProductLocalePanel:true, ProductImagesPanel:true, ProductAttachmentsPanel:true,
    ProductVariantsPanel:true, ProductRelationsPanel:true, ProductSeoPanel:true,
    ProductPublishPanel:true, EnglishReview:true
  }}})
  await flushPromises()
  return {router, wrapper}
}

const categories = [{id:1,nameZh:'分类一'}, {id:2,nameZh:'分类二'}]
const current = {id:1, productCode:'P1', categoryId:1}
const field = {attributeId:10, nameZh:'直径', dataType:'NUMBER'}

describe('product editor', () => {
  afterEach(() => { vi.resetAllMocks(); localStorage.clear() })

  it('loads the schema for the restored category and retains zero values', async () => {
    localStorage.setItem('yongtuo.draft.product.1', JSON.stringify({
      model:{categoryId:2,attributes:[{attributeId:10,numericValue:0}]}
    }))
    get.mockResolvedValueOnce(categories).mockResolvedValueOnce(current).mockResolvedValueOnce([field])
    const {wrapper} = await editor()
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      '/categories/tree', '/products/1', '/categories/2/attributes'
    ])
    expect(wrapper.get('select').element.value).toBe('2')
    expect(wrapper.get<HTMLInputElement>('input[aria-label="直径"]').element.value).toBe('0')
    expect(wrapper.text()).toContain('有未保存的修改')
    wrapper.unmount()
  })

  it('ignores an older schema and keeps the next product editable', async () => {
    let finish!: (fields:unknown[]) => void
    get.mockResolvedValueOnce(categories).mockResolvedValueOnce(current)
      .mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
      .mockResolvedValueOnce(categories).mockResolvedValueOnce({id:2, productCode:'P2', categoryId:2})
      .mockResolvedValueOnce([{...field,nameZh:'宽度'}])
    const {wrapper,router} = await editor()
    await router.push('/products/2')
    await flushPromises()
    finish([field])
    await flushPromises()
    expect(wrapper.text()).toContain('P2')
    expect(wrapper.text()).toContain('宽度')
    expect(wrapper.text()).not.toContain('直径')
    expect(wrapper.get('fieldset').element.disabled).toBe(false)
    wrapper.unmount()
  })
})

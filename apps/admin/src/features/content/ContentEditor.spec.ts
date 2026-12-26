import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ContentEditor from './ContentEditor.vue'

const {get, confirmAction} = vi.hoisted(() => ({get:vi.fn(), confirmAction:vi.fn()}))
vi.mock('../auth/client', () => ({api:{get}}))
vi.mock('../../shared/confirm', () => ({confirmAction}))

async function mountEditor() {
  const router = createRouter({history:createMemoryHistory(), routes:[
    {path:'/cases/:id', meta:{kind:'cases'}, component:ContentEditor}
  ]})
  await router.push('/cases/1')
  const wrapper = mount({template:'<RouterView/>'}, {global:{plugins:[router], stubs:{
    FormFields:{props:['model'],template:'<span>{{model.titleZh}}</span>'},
    MediaField:true, RichTextEditor:true, EnglishReview:true, ElButton:true
  }}})
  await flushPromises()
  return {router, wrapper}
}

function mockCases(first:unknown) {
  get.mockImplementation(async (url:string) => {
    if (url === '/products/options') return [{id:5, nameZh:'样品', productCode:'P-5'}]
    if (url === '/categories/tree') return []
    if (url === '/cases/1') return first
    if (url === '/cases/2') return {base:{id:2, titleZh:'新案例'},productIds:[5]}
    throw new Error('Unexpected request ' + url)
  })
}

describe('case editor', () => {
  afterEach(() => { vi.clearAllMocks(); localStorage.clear() })

  it('starts the option requests immediately and discards a previous case arriving late', async () => {
    let finish!: (value:unknown) => void
    mockCases(new Promise(resolve => { finish = resolve }))
    const {router, wrapper} = await mountEditor()
    expect(get.mock.calls.map(([url]) => url)).toEqual(['/cases/1', '/products/options', '/categories/tree'])
    await router.push('/cases/2')
    await flushPromises()
    finish({base:{id:1,titleZh:'旧案例'},productIds:[]})
    await flushPromises()
    expect(wrapper.text()).toContain('新案例')
    expect(wrapper.text()).not.toContain('旧案例')
    const option = wrapper.get('option')
    expect(option.text()).toContain('P-5')
    expect(option.element.selected).toBe(true)
    expect(wrapper.text()).not.toContain('有未保存的修改')
    wrapper.unmount()
  })

  it('never restores the previous local draft over a different case', async () => {
    let accept!: (result:boolean) => void
    localStorage.setItem('yongtuo.draft.cases.1', JSON.stringify({model:{id:1,titleZh:'旧草稿'}}))
    confirmAction.mockReturnValueOnce(new Promise(resolve => { accept = resolve }))
    mockCases({base:{id:1,titleZh:'旧案例'}})
    const {router, wrapper} = await mountEditor()
    expect(confirmAction).toHaveBeenCalledOnce()
    await router.push('/cases/2')
    await flushPromises()
    accept(true)
    await flushPromises()
    expect(wrapper.text()).toContain('新案例')
    expect(wrapper.text()).not.toContain('旧草稿')
    wrapper.unmount()
  })
})

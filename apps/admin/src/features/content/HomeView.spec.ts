import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it, vi } from 'vitest'
import HomeView from './HomeView.vue'

const get = vi.hoisted(() => vi.fn())
vi.mock('../auth/client', () => ({api:{get}}))
vi.mock('../../shared/confirm', () => ({confirmAction:vi.fn()}))

it('loads all four featured selectors with the home request and skips them on fixed pages', async () => {
  const router = createRouter({history:createMemoryHistory(), routes:[
    {path:'/pages', component:HomeView}, {path:'/home', component:HomeView}
  ]})
  get.mockResolvedValueOnce({sections:{}}).mockResolvedValueOnce({
    sections:{}, business:[], cases:[18],
    options:{products:[], cases:[{id:18,label:'已发布案例'}], certificates:[], articles:[]}
  })
  await router.push('/pages')
  const view = mount({template:'<RouterView/>'}, {global:{plugins:[router],
    stubs:{FixedSectionEditor:true, BusinessEditor:true, ElButton:true}}})
  await flushPromises()
  expect(view.find('.selection-grid').exists()).toBe(false)
  await router.push('/home')
  await flushPromises()
  expect(view.findAll('.selection-grid')).toHaveLength(4)
  expect(view.get('.selection-options label').text()).toBe('已发布案例')
  expect(view.get('ol li').text()).toContain('已发布案例')
  expect(get.mock.calls.map(([url]) => url)).toEqual(['/home', '/home?includeOptions=true'])
  view.unmount()
})

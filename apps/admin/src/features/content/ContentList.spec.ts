import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContentList from './ContentList.vue'

const {get, remove} = vi.hoisted(() => ({get:vi.fn(), remove:vi.fn()}))
vi.mock('../auth/client', () => ({ api: { get, delete:remove } }))
vi.mock('../../shared/confirm', () => ({ confirmAction: async () => true }))

describe('content list navigation', () => {
  beforeEach(() => { get.mockReset(); remove.mockReset() })

  it('uses the case ID and title when a server sends the full nested response', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{path:'/cases/:id?', meta:{kind:'cases'}, component:ContentList}]
    })
    await router.push('/cases')
    get.mockResolvedValueOnce({total:1, items:[
      {base:{id:81, titleZh:'装配案例', status:'PUBLISHED', englishStatus:'CONFIRMED'}, productIds:[5]}
    ]})
    const wrapper = mount(ContentList, {global:{plugins:[router]}})
    await flushPromises()
    expect(wrapper.get('tbody tr').text()).toContain('装配案例')
    expect(wrapper.get('tbody tr').text()).toContain('已发布')
    expect(wrapper.get('tbody a').attributes('href')).toBe('/cases/81')
    expect(wrapper.get('.actions a').attributes('href')).toBe('/cases/81')
    wrapper.unmount()
  })

  it('goes back a page when deleting the last case and clears stale rows on failure', async () => {
    const router = createRouter({history:createMemoryHistory(), routes:[
      {path:'/cases/:id?', meta:{kind:'cases'}, component:ContentList}
    ]})
    await router.push('/cases')
    get.mockResolvedValueOnce({total:25,items:[{id:31,titleZh:'首页案例'}]})
      .mockResolvedValueOnce({total:25,items:[{id:7,titleZh:'末页案例'}]})
      .mockResolvedValueOnce({total:24,items:[]})
      .mockRejectedValueOnce(new Error('列表加载失败'))
      .mockResolvedValueOnce({total:24,items:[{id:31,titleZh:'首页案例'}]})
    const wrapper = mount(ContentList, {global:{plugins:[router]}})
    await flushPromises()
    await wrapper.get('.pagination button:last-child').trigger('click')
    await flushPromises()
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledExactlyOnceWith('/cases/7')
    expect(get).toHaveBeenLastCalledWith('/cases?page=1&pageSize=24&view=row')
    expect(wrapper.get('[role="alert"]').text()).toContain('列表加载失败')
    expect(wrapper.find('tbody tr').exists()).toBe(false)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.get('tbody').text()).toContain('首页案例')
    wrapper.unmount()
  })

  it('loads the first page once on a new section and ignores late results from the previous one', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['articles', 'cases'].map(kind => ({ path: '/' + kind, meta: { kind }, component: ContentList }))
    })
    await router.push('/articles')
    let finishArticles!: () => void
    get.mockResolvedValueOnce({ total: 25, items: [{ id: 1, titleZh: '新闻一' }] })
      .mockReturnValueOnce(new Promise(resolve => {
        finishArticles = () => resolve({ total: 25, items: [{ id: 25, titleZh: '旧新闻' }] })
      }))
      .mockResolvedValue({ total: 1, items: [{ id: 2, titleZh: '新案例' }] })
    const wrapper = mount(ContentList, { global: { plugins: [router] } })
    await flushPromises()
    await wrapper.get('.pagination button:last-child').trigger('click')
    await router.push('/cases')
    await flushPromises()
    finishArticles()
    await flushPromises()
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      '/articles?page=1&pageSize=24&view=row', '/articles?page=2&pageSize=24&view=row', '/cases?page=1&pageSize=24&view=row'
    ])
    expect(wrapper.text()).toContain('共 1 项')
    expect(wrapper.text()).toContain('新案例')
    expect(wrapper.text()).not.toContain('旧新闻')
    wrapper.unmount()
  })
})

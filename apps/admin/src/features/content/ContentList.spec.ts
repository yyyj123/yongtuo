import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import ContentList from './ContentList.vue'

const get = vi.hoisted(() => vi.fn())
vi.mock('../auth/client', () => ({ api: { get } }))
vi.mock('../../shared/confirm', () => ({ confirmAction: vi.fn() }))

describe('content list navigation', () => {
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
      '/articles?page=1&pageSize=24', '/articles?page=2&pageSize=24', '/cases?page=1&pageSize=24'
    ])
    expect(wrapper.text()).toContain('共 1 项')
    expect(wrapper.text()).toContain('新案例')
    expect(wrapper.text()).not.toContain('旧新闻')
    wrapper.unmount()
  })
})

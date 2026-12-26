import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '../auth/client'
import ProductList from './ProductList.vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('../../shared/confirm', () => ({ confirmAction: async () => true }))

const row = {id:7, categoryId:3, productCode:'P-7', nameZh:'样品', status:'DRAFT', englishStatus:'EMPTY'}
const page = (items = [row], current = 1, total = 1) =>
  ({items, page:current, total, totalPages:Math.ceil(total / 24)})
const mountList = () => mount(ProductList, {global: {stubs: {RouterLink: {template:'<a><slot/></a>'}}}})

describe('product list requests', () => {
  beforeEach(() => {
    vi.spyOn(api, 'get').mockImplementation(async url => url === '/categories/tree' ? [] : page())
  })
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

  it('debounces input, reuses category data and ignores an older response', async () => {
    vi.useFakeTimers()
    const view = mountList()
    await flushPromises()
    let resolve!: (value: unknown) => void
    vi.mocked(api.get).mockReturnValueOnce(new Promise(done => { resolve = done }))
    await view.get('input').setValue('P')
    await view.get('input').setValue('P-7')
    await vi.advanceTimersByTimeAsync(250)
    await view.get('select[aria-label="发布状态"]').setValue('DRAFT')
    await flushPromises()
    resolve(page([{...row, nameZh:'过期数据'}]))
    await flushPromises()
    expect(vi.mocked(api.get).mock.calls.map(([url]) => url)).toEqual([
      '/products/page?page=1&pageSize=24', '/categories/tree',
      '/products/page?page=1&pageSize=24&keyword=P-7',
      '/products/page?page=1&pageSize=24&keyword=P-7&status=DRAFT'
    ])
    expect(view.text()).toContain('样品')
    expect(view.text()).not.toContain('过期数据')
    view.unmount()
  })

  it('removes stale actions on filter failure and retries with the current filter', async () => {
    const view = mountList()
    await flushPromises()
    expect(view.text()).toContain('样品')
    vi.mocked(api.get).mockRejectedValueOnce(new Error('暂时无法连接'))
    await view.get('select[aria-label="发布状态"]').setValue('PUBLISHED')
    await flushPromises()
    expect(view.get('[role="alert"]').text()).toContain('暂时无法连接')
    expect(view.find('.actions').exists()).toBe(false)
    vi.mocked(api.get).mockResolvedValueOnce(page([{...row, nameZh:'新产品', status:'PUBLISHED'}]))
    await view.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(api.get).toHaveBeenLastCalledWith('/products/page?page=1&pageSize=24&status=PUBLISHED')
    expect(view.text()).toContain('新产品')
    view.unmount()
  })

  it('refreshes a stale row after a conflict without overwriting product details', async () => {
    const put = vi.spyOn(api, 'put').mockRejectedValueOnce(new ApiError(20006, 'Conflict', 409))
    const view = mountList()
    await flushPromises()
    vi.mocked(api.get).mockResolvedValueOnce(page([{...row, status:'PUBLISHED'}]))
    await view.get('.actions button:nth-of-type(2)').trigger('click')
    await flushPromises()
    expect(put).toHaveBeenCalledExactlyOnceWith('/products/7/status',
      {categoryId:3, expectedStatus:'DRAFT', status:'PUBLISHED'})
    expect(view.text()).toContain('已发布')
    expect(view.text()).toContain('核对最新列表')
    view.unmount()
  })

  it('returns to the last populated page after removing its final match', async () => {
    vi.spyOn(api, 'delete').mockResolvedValue(undefined)
    vi.mocked(api.get).mockResolvedValueOnce(page([row], 1, 25)).mockResolvedValueOnce([])
      .mockResolvedValueOnce(page([row], 2, 25)).mockResolvedValueOnce(page([], 2, 24))
      .mockResolvedValueOnce(page([{...row, nameZh:'第一页'}], 1, 24))
    const view = mountList()
    await flushPromises()
    await view.get('.pagination button:last-child').trigger('click')
    await flushPromises()
    await view.get('.actions button:last-child').trigger('click')
    await flushPromises()
    expect(api.get).toHaveBeenLastCalledWith('/products/page?page=1&pageSize=24')
    expect(view.text()).toContain('第一页')
    expect(view.text()).toContain('1 / 1')
    view.unmount()
  })
})

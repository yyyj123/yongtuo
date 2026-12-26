import { flushPromises, mount } from '@vue/test-utils'
import { ElButton } from 'element-plus/es/components/button/index'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EnglishReview from './EnglishReview.vue'

const ask = vi.hoisted(() => vi.fn())
vi.mock('../../shared/confirm', () => ({ confirmAction: ask }))
const fetcher = vi.fn()
beforeEach(() => {
  ask.mockReset()
  fetcher.mockReset()
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => vi.unstubAllGlobals())

function review(model: Record<string, unknown>) {
  return mount(EnglishReview, {
    props: { type: 'PRODUCT', model, dirty: false, busy: false },
    global: { components: { ElButton } }
  })
}
const confirmed = { id: 1, nameZh: '产品', nameEn: 'Reviewed', englishStatus: 'CONFIRMED' }
describe('English draft controls', () => {
  it('requires a saved record and Chinese source text, with no automatic requests', async () => {
    const wrapper = review({ nameZh: '产品' })
    const generate = wrapper.get('button')
    expect(generate.text()).toBe('生成英文初稿')
    expect(generate.element.disabled).toBe(true)
    await wrapper.setProps({ model: { id: 1, nameZh: '  ' } })
    expect(generate.element.disabled).toBe(true)
    await wrapper.setProps({ model: { ...confirmed }, dirty: true })
    expect(generate.element.disabled).toBe(true)
    await wrapper.setProps({ dirty: false, busy: true })
    expect(generate.element.disabled).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('keeps reviewed text when replacement is cancelled', async () => {
    const wrapper = review({ ...confirmed })
    ask.mockResolvedValueOnce(false)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('覆盖'), expect.any(String), '覆盖并生成')
    expect(fetcher).not.toHaveBeenCalled()
    expect(wrapper.emitted('changed')).toBeUndefined()
    expect(wrapper.get('[role=status]').text()).toBe('已确认')
  })

  it('reports the unavailable service without discarding the saved English', async () => {
    const wrapper = review({ ...confirmed })
    ask.mockResolvedValueOnce(true)
    fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ code: 50001 }), { status: 503 }))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/v1/admin/translation/draft', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ resourceType: 'PRODUCT', resourceId: 1, fields: ['name'], replaceConfirmed: true })
    }))
    expect(wrapper.get('[role=alert]').text()).toBe('此功能尚未配置服务，请联系维护人员完成配置。')
    expect(wrapper.emitted('changed')).toBeUndefined()
    expect(wrapper.get('[role=status]').text()).toBe('已确认')
    expect(wrapper.get('button').element.disabled).toBe(false)
  })

  it('refreshes the saved draft once and never confirms it automatically', async () => {
    const wrapper = review({ id: 1, nameZh: '产品', englishStatus: 'EMPTY' })
    fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ data: { englishStatus: 'AI_DRAFT' } })))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(ask).not.toHaveBeenCalled()
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/v1/admin/translation/draft', expect.any(Object))
    expect(wrapper.emitted('changed')).toHaveLength(1)
  })
})

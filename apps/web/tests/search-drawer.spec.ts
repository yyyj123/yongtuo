import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SearchDrawer from '../components/SearchDrawer.vue'

describe('search suggestions', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('discards outdated suggestions and retries the retained keyword on reopen', async () => {
    const wrapper = await mountSuspended(SearchDrawer, {props: {open: true}})
    const input = wrapper.get('input')
    const first = Promise.withResolvers<unknown>()
    const request = vi.fn().mockReturnValueOnce(first.promise)
      .mockResolvedValue({data: [{slug: 'bolt', label: '螺栓', productCode: 'YT-B'}]})
    vi.stubGlobal('$fetch', request)
    vi.useFakeTimers()
    try {
      await input.setValue('螺')
      await vi.advanceTimersByTimeAsync(300)
      expect(request).toHaveBeenCalledTimes(1)
      const signal = request.mock.calls[0][1].signal
      await input.setValue('螺栓')
      expect(signal.aborted).toBe(true)
      await vi.advanceTimersByTimeAsync(300)
      first.resolve({data: [{slug: 'old', label: '旧结果'}]})
      await vi.advanceTimersByTimeAsync(0)
      expect(wrapper.get('.suggestions').text()).toContain('螺栓')
      expect(wrapper.text()).not.toContain('旧结果')

      await input.setValue(' 螺栓 ')
      await vi.advanceTimersByTimeAsync(300)
      expect(request).toHaveBeenCalledTimes(2)
      await wrapper.setProps({open: false})
      expect(wrapper.find('.suggestions').exists()).toBe(false)
      await wrapper.setProps({open: true})
      await vi.advanceTimersByTimeAsync(300)
      expect(request).toHaveBeenCalledTimes(3)
      expect(wrapper.get('.suggestions').text()).toContain('螺栓')
    } finally {
      wrapper.unmount()
    }
  })
})

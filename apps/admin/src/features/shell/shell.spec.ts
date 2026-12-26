import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Dashboard from '../../views/DashboardView.vue'
import Shell from './ManagementShell.vue'
import { api } from '../auth/client'
vi.mock('../auth/client', () => ({ api: { get: vi.fn(async (path: string) => path === '/products/counts' ? {total:421, drafts:23} : {total:7, items:[]}) } }))
describe('management workspace', () => {
 it('shows all six approved navigation groups', () => {
  const wrapper = mount(Shell, {global:{stubs:{RouterLink:true, RouterView:true}}})
  for(const name of ['控制台','产品管理','内容管理','资料管理','网站设置','系统设置']) expect(wrapper.text()).toContain(name)
 })
 it('shows product counts without downloading the catalog and never invents recent changes', async () => {
  const wrapper = mount(Dashboard, {global:{stubs:{RouterLink:true}}}); await flushPromises()
  expect(api.get).toHaveBeenCalledWith('/products/counts')
  expect(api.get).not.toHaveBeenCalledWith('/products')
  expect(wrapper.findAll('dd').map(el=>el.text())).toEqual(['421','23','7','7'])
  expect(wrapper.text()).toContain('暂无操作记录')
 })
})

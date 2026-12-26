import {describe, expect, it} from 'vitest'
import {cleanPublicImageCopy} from '../utils/public-image-copy'

describe('public copy', () => {
  it('keeps the original data when no legacy captions exist', () => {
    const page = {items:[{name:'零件 A',slug:'a',summary:null,code:'AIA-01',available:true}], total:1}
    expect(cleanPublicImageCopy(page)).toBe(page)
  })

  it('copies only affected branches and removes repeated captions without editing the source', () => {
    const original = Object.freeze({title:'示例',summary:'展示示例 · AI 配图。配图为 AI 生成的通用示意图。'})
    const sibling = {title:'未变更'}
    const source = {items:[original, sibling], text:'AI illustration · not an actual photograph'.repeat(2)}
    const result = cleanPublicImageCopy(source)
    expect(result).toEqual({items:[{title:'示例',summary:'展示示例。'}, sibling],text:''})
    expect(result.items[1]).toBe(sibling)
    expect(original.summary).toContain('AI 配图')
    expect(cleanPublicImageCopy(result)).toBe(result)
  })
})

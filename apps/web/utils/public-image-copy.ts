// Remove legacy image captions from public copy without changing stored records.
const imageCopy = [
  ['配图为 AI 通用示意，不代表该条目的实际外观；', ''],
  ['配图为 AI 生成的通用示意图，不代表本条目的实际外观。', ''],
  ['配图为 AI 生成的通用示意图。', ''],
  ['展示示例 · AI 配图。', '展示示例。'],
  ['AI 生成示意图 · 非实拍', ''],
  ['AI illustration · not an actual photograph', ''],
] as const

export function cleanPublicImageCopy<T>(value: T): T {
  if (typeof value === 'string') {
    // Every legacy caption contains this marker. Skip ordinary text, URLs and identifiers.
    if (!value.includes('AI')) return value
    return imageCopy.reduce<string>((text, [from, to]) => text.replaceAll(from, to), value) as T
  }
  if (Array.isArray(value)) {
    let copy: unknown[] | undefined
    for (let index = 0; index < value.length; index++) {
      const item = cleanPublicImageCopy(value[index])
      if (item !== value[index]) {
        copy ??= value.slice()
        copy[index] = item
      }
    }
    return (copy ?? value) as T
  }
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>
    let copy: Record<string, unknown> | undefined
    for (const key of Object.keys(source)) {
      const item = cleanPublicImageCopy(source[key])
      if (item !== source[key]) {
        copy ??= {...source}
        copy[key] = item
      }
    }
    return (copy ?? value) as T
  }
  return value
}

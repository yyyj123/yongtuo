export type Product = Record<string, any>
export function flattenCategories(tree: any[], depth=0): any[] { return tree.flatMap(c=>[{...c,label:'　'.repeat(depth)+c.nameZh},...flattenCategories(c.children||[],depth+1)]) }
export interface ProductRow {
  id: number
  categoryId: number
  productCode: string
  nameZh: string
  isFeatured: boolean
  sortOrder: number
  status: 'DRAFT' | 'PUBLISHED' | 'OFFLINE'
  englishStatus: 'EMPTY' | 'AI_DRAFT' | 'CONFIRMED'
}
export type ProductPage = {items: ProductRow[]; page: number; total: number; totalPages: number}

export function productListUrl(page: number, filter: {keyword: string; category: string; status: string}) {
  const params = new URLSearchParams({page: String(page), pageSize: '24'})
  if (filter.keyword.trim()) params.set('keyword', filter.keyword.trim())
  if (filter.category) params.set('categoryId', filter.category)
  if (filter.status) params.set('status', filter.status)
  return '/products/page?' + params.toString()
}

export function statusPayload(row: Pick<ProductRow, 'categoryId' | 'status'>) {
  return {
    categoryId: row.categoryId,
    expectedStatus: row.status,
    status: row.status === 'PUBLISHED' ? 'OFFLINE' : 'PUBLISHED'
  }
}
export const statusNames:Record<string,string>={DRAFT:'草稿',PUBLISHED:'已发布',OFFLINE:'已下架'}
export const englishNames:Record<string,string>={EMPTY:'未填写',AI_DRAFT:'AI 初稿',CONFIRMED:'已确认'}


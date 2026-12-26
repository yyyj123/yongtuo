import {describe,it,expect} from 'vitest'
import {filterQuery,filterRouteQuery,updateFilter,filterChips} from '../utils/filters'
describe('URL filters',()=>{
 it('uses the same valid attribute keys and values for requests and chips', () => {
   const source = {'attr.outer-diameter': 0, 'attr.finish': ['black', null, ' ', 'zinc'], 'attr.bad.name': 'x'}
   expect(filterQuery(source)).toBe('attr.outer-diameter=0&attr.finish=black&attr.finish=zinc&pageSize=24')
   expect(filterChips(source)).toEqual([
     {key: 'attr.outer-diameter', value: '0'},
     {key: 'attr.finish', value: 'black'},
     {key: 'attr.finish', value: 'zinc'}
   ])
 })
 it('applies only valid filters while dropping old pagination and unrelated arrays', () => {
   expect(filterRouteQuery({page: 5, pageSize: 100, keyword: 'bolt', category: '', junk: ['a', 'b'],
     'attr.finish': ['black', 'zinc'], 'attr.outer-diameter': 0})).toEqual({
     keyword: 'bolt', 'attr.finish': ['black', 'zinc'], 'attr.outer-diameter': '0'
   })
 })
 it('preserves category and repeated attribute values through serialization',()=>{expect(filterQuery({category:'test','attr.material':['steel','brass'],'attr.diameter':'10',page:'2',junk:'bad'})).toBe('category=test&attr.material=steel&attr.material=brass&attr.diameter=10&page=2&pageSize=24')})
 it('resets pagination on filter change and makes each value removable',()=>{expect(updateFilter({category:'test',page:'3','attr.material':['steel','brass']},'attr.material',['brass'])).toEqual({category:'test','attr.material':['brass']});expect(filterChips({'attr.material':['steel','brass']})).toHaveLength(2)})
})

package com.yongtuo.site.product;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface ProductMapper extends BaseMapper<Product> {
    String ADMIN_FILTERS = """
            FROM product WHERE deleted_at IS NULL
            <if test="categoryId != null"> AND category_id = #{categoryId} </if>
            <if test="status != null"> AND status = #{status} </if>
            <if test="keyword != null">
              AND (LOCATE(#{keyword}, name_zh) > 0 OR LOCATE(#{keyword}, name_en) > 0
                   OR LOCATE(#{keyword}, product_code) > 0)
            </if>
            """;

    @Select("<script>SELECT id, category_id, product_code, name_zh, english_status, is_featured, sort_order, status "
            + ADMIN_FILTERS + " ORDER BY sort_order, id LIMIT #{limit} OFFSET #{offset}</script>")
    List<AdminProductRow> selectAdminPage(@Param("categoryId") Long categoryId, @Param("status") ProductStatus status,
                                          @Param("keyword") String keyword, @Param("limit") int limit,
                                          @Param("offset") long offset);

    @Select("<script>SELECT COUNT(*) " + ADMIN_FILTERS + "</script>")
    long countAdminMatches(@Param("categoryId") Long categoryId, @Param("status") ProductStatus status,
                           @Param("keyword") String keyword);

    @Select("""
            SELECT COUNT(*) AS total, COUNT(CASE WHEN status = 'DRAFT' THEN 1 END) AS drafts
            FROM product WHERE deleted_at IS NULL
            """)
    ProductCounts selectLiveCounts();

    @Select("SELECT id, product_code, name_zh FROM product WHERE deleted_at IS NULL ORDER BY sort_order, id")
    List<AdminProductOption> selectAdminOptions();

    @Select("SELECT * FROM product WHERE id = #{id} AND deleted_at IS NULL FOR UPDATE")
    Product selectLiveByIdForUpdate(long id);
}

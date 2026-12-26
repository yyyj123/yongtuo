package com.yongtuo.site.casestudy;

import static com.yongtuo.site.content.RichTextSanitizer.clean;
import com.yongtuo.site.content.PublicationPolicy;
import com.yongtuo.site.content.ContentListing;
import com.yongtuo.site.content.ContentPage;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class CaseStudyRepository {
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private static final DataClassRowMapper<CaseStudy> ROW = new DataClassRowMapper<>(CaseStudy.class);
    CaseStudyRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
    }
    void lockWrites() { jdbc.queryForList("SELECT id FROM product_category ORDER BY id FOR UPDATE",Long.class); }
    Optional<CaseStudy> find(long id) {
        return jdbc.query("SELECT * FROM case_study WHERE id=? AND deleted_at IS NULL",ROW,id).stream().findFirst();
    }
    Optional<CaseStudy> publicDetail(String slug, boolean en) {
        return jdbc.query("SELECT * FROM case_study WHERE slug=? AND "+PublicationPolicy.publicPredicate(en),ROW,slug).stream().findFirst();
    }
    List<CaseStudy> list(boolean pub,boolean en,int page,int size) {
        return jdbc.query("SELECT * FROM case_study WHERE "+(pub?PublicationPolicy.publicPredicate(en):"deleted_at IS NULL")
                +" ORDER BY sort_order,id DESC LIMIT ? OFFSET ?",ROW,size,(long)(page-1)*size);
    }
    ContentPage<?> summaries(boolean published, boolean en, int page, int size) {
        return ContentListing.cases(jdbc, published, en, page, size);
    }
    long count(boolean pub,boolean en) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM case_study WHERE "+(pub?PublicationPolicy.publicPredicate(en):"deleted_at IS NULL"),Long.class);
    }
    long featuredCount(long exceptId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM case_study WHERE deleted_at IS NULL AND is_featured=1 AND id<>?",Long.class,exceptId);
    }
    boolean validReferences(List<Long> products,List<Long> categories) {
        if (!categories.isEmpty() && named.queryForList("""
                SELECT id FROM product_category WHERE id IN (:ids) AND status='ACTIVE'
                AND deleted_at IS NULL ORDER BY id FOR UPDATE
                """, Map.of("ids", categories), Long.class).size() != categories.size()) return false;
        return products.isEmpty() || named.queryForList("""
                SELECT id FROM product WHERE id IN (:ids) AND deleted_at IS NULL ORDER BY id FOR UPDATE
                """, Map.of("ids", products), Long.class).size() == products.size();
    }
    long save(Long id,CaseStudyInput a) {
        Object[] fields={a.slug(),a.titleZh(),a.titleEn(),a.coverImage(),a.summaryZh(),a.summaryEn(),clean(a.contentZh()),clean(a.contentEn()),
                a.languageMode().name(),a.englishStatus().name(),a.status().name(),a.isFeatured(),a.sortOrder(),
                a.seoTitleZh(),a.seoTitleEn(),a.seoDescriptionZh(),a.seoDescriptionEn(),clean(a.applicationSceneZh()),
                clean(a.applicationSceneEn()),clean(a.requirementZh()),clean(a.requirementEn()),clean(a.solutionZh()),clean(a.solutionEn())};
        if(id==null) {
            jdbc.update("""
                    INSERT INTO case_study(slug,title_zh,title_en,cover_image,summary_zh,summary_en,content_zh,content_en,
                        language_mode,english_status,status,is_featured,sort_order,seo_title_zh,seo_title_en,
                        seo_description_zh,seo_description_en,application_scene_zh,application_scene_en,
                        requirement_zh,requirement_en,solution_zh,solution_en)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,fields);
            id=jdbc.queryForObject("SELECT id FROM case_study WHERE slug=?",Long.class,a.slug());
        } else {
            Object[] args=java.util.Arrays.copyOf(fields,fields.length+1); args[fields.length]=id;
            jdbc.update("""
                    UPDATE case_study SET slug=?,title_zh=?,title_en=?,cover_image=?,summary_zh=?,summary_en=?,
                        content_zh=?,content_en=?,language_mode=?,english_status=?,status=?,is_featured=?,sort_order=?,
                        seo_title_zh=?,seo_title_en=?,seo_description_zh=?,seo_description_en=?,application_scene_zh=?,
                        application_scene_en=?,requirement_zh=?,requirement_en=?,solution_zh=?,solution_en=? WHERE id=?
                    """,args);
        }
        jdbc.update("UPDATE case_study SET published_at=COALESCE(published_at,CURRENT_TIMESTAMP) WHERE id=? AND status='PUBLISHED'",id);
        return id;
    }
    void relations(long id,List<Long> products,List<Long> categories,List<String> images) {
        jdbc.update("DELETE FROM case_product WHERE case_id=?",id);
        jdbc.update("DELETE FROM case_category WHERE case_id=?",id);
        jdbc.update("DELETE FROM case_image WHERE case_id=?",id);
        for(long product:products) jdbc.update("INSERT INTO case_product(case_id,product_id) VALUES (?,?)",id,product);
        for(long category:categories) jdbc.update("INSERT INTO case_category(case_id,category_id) VALUES (?,?)",id,category);
        for(int i=0;i<images.size();i++) jdbc.update("INSERT INTO case_image(case_id,sort_order,image_url) VALUES (?,?,?)",id,i,images.get(i));
    }
    List<CaseAdminDetail> adminViews(List<CaseStudy> rows) {
        if (rows.isEmpty()) return List.of();
        var ids = rows.stream().map(CaseStudy::id).toList();
        var products = byCase(ids, """
                SELECT case_id, product_id FROM case_product WHERE case_id IN (:ids)
                ORDER BY case_id, product_id
                """, (rs, i) -> rs.getLong("product_id"));
        var categories = byCase(ids, """
                SELECT case_id, category_id FROM case_category WHERE case_id IN (:ids)
                ORDER BY case_id, category_id
                """, (rs, i) -> rs.getLong("category_id"));
        var images = images(ids);
        return rows.stream().map(a -> new CaseAdminDetail(a, products.getOrDefault(a.id(), List.of()),
                categories.getOrDefault(a.id(), List.of()), images.getOrDefault(a.id(), List.of()))).toList();
    }

    List<PublicCaseStudy> publicViews(List<CaseStudy> rows, boolean en) {
        if (rows.isEmpty()) return List.of();
        var ids = rows.stream().map(CaseStudy::id).toList();
        var link = new DataClassRowMapper<>(PublicCaseStudy.Link.class);
        var products = byCase(ids, """
                SELECT cp.case_id, p.id, p.slug, p.%s AS name
                FROM case_product cp JOIN product p ON p.id=cp.product_id
                JOIN product_category c ON c.id=p.category_id
                WHERE cp.case_id IN (:ids) AND p.status='PUBLISHED' AND p.deleted_at IS NULL
                AND c.status='ACTIVE' AND c.deleted_at IS NULL %s
                ORDER BY cp.case_id, p.sort_order, p.id
                """.formatted(en ? "name_en" : "name_zh", en ? "AND p.english_status='CONFIRMED'" : ""), link);
        var categories = byCase(ids, """
                SELECT cc.case_id, c.id, c.slug, c.%s AS name
                FROM case_category cc JOIN product_category c ON c.id=cc.category_id
                WHERE cc.case_id IN (:ids) AND c.status='ACTIVE' AND c.deleted_at IS NULL
                ORDER BY cc.case_id, c.sort_order, c.id
                """.formatted(en ? "name_en" : "name_zh"), link);
        var images = images(ids);
        return rows.stream().map(a -> new PublicCaseStudy(a.id(), a.slug(), en ? a.titleEn() : a.titleZh(),
                a.coverImage(), en ? a.summaryEn() : a.summaryZh(), clean(en ? a.contentEn() : a.contentZh()),
                clean(en ? a.applicationSceneEn() : a.applicationSceneZh()),
                clean(en ? a.requirementEn() : a.requirementZh()), clean(en ? a.solutionEn() : a.solutionZh()),
                en ? a.seoTitleEn() : a.seoTitleZh(), en ? a.seoDescriptionEn() : a.seoDescriptionZh(),
                products.getOrDefault(a.id(), List.of()), categories.getOrDefault(a.id(), List.of()),
                images.getOrDefault(a.id(), List.of()))).toList();
    }

    private Map<Long, List<String>> images(List<Long> ids) {
        return byCase(ids, """
                SELECT case_id, image_url FROM case_image WHERE case_id IN (:ids) ORDER BY case_id, sort_order
                """, (rs, i) -> rs.getString("image_url"));
    }

    // Load each relation separately so multiple products, categories and images never multiply one another.
    private <T> Map<Long, List<T>> byCase(List<Long> ids, String sql, RowMapper<T> mapper) {
        return named.query(sql, Map.of("ids", ids), rs -> {
            Map<Long, List<T>> result = new HashMap<>();
            int index = 0;
            while (rs.next()) {
                result.computeIfAbsent(rs.getLong("case_id"), key -> new ArrayList<>()).add(mapper.mapRow(rs, index++));
            }
            return result;
        });
    }
    List<CaseSummary> related(long productId,long categoryId,boolean en) {
        return jdbc.query("SELECT id,slug,"+(en?"title_en":"title_zh")+" AS title,cover_image,"
                +(en?"summary_en":"summary_zh")+" AS summary FROM case_study WHERE "+PublicationPolicy.publicPredicate(en)
                +" AND (id IN (SELECT case_id FROM case_product WHERE product_id=?) OR id IN (SELECT case_id FROM case_category WHERE category_id=?))"
                +" ORDER BY sort_order,id DESC",new DataClassRowMapper<>(CaseSummary.class),productId,categoryId);
    }
    void delete(long id) { jdbc.update("UPDATE case_study SET deleted_at=CURRENT_TIMESTAMP,is_featured=0 WHERE id=?",id); }
}

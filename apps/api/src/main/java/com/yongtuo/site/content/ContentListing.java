package com.yongtuo.site.content;

import com.yongtuo.site.product.EnglishStatus;
import com.yongtuo.site.product.ProductStatus;
import java.util.Map;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

/** Lightweight rows shared by article and case lists. Only detail pages need the rich text and relations. */
public final class ContentListing {
    public record AdminRow(long id, String titleZh, String titleEn, ProductStatus status,
                           EnglishStatus englishStatus, boolean isFeatured) {}
    public record Card(long id, String slug, String title, String coverImage, String summary) {}

    private static final DataClassRowMapper<AdminRow> ADMIN = new DataClassRowMapper<>(AdminRow.class);
    private static final DataClassRowMapper<Card> PUBLIC = new DataClassRowMapper<>(Card.class);

    private ContentListing() {}

    public static ContentPage<?> articles(JdbcTemplate jdbc, boolean published, boolean en,
                                          int page, int size, String category) {
        String from = " FROM article WHERE " + (published ? PublicationPolicy.articlePredicate(en) : "deleted_at IS NULL");
        if (category != null && !category.isBlank()) {
            from += " AND category_id IN (SELECT id FROM article_category WHERE slug=:category)";
        }
        return query(jdbc, from, published, en, page, size, category);
    }

    public static ContentPage<?> cases(JdbcTemplate jdbc, boolean published, boolean en, int page, int size) {
        String from = " FROM case_study WHERE " + (published ? PublicationPolicy.publicPredicate(en) : "deleted_at IS NULL");
        return query(jdbc, from, published, en, page, size, null);
    }

    private static ContentPage<?> query(JdbcTemplate jdbc, String from, boolean published, boolean en,
                                         int page, int size, String category) {
        String fields = "id, title_zh, title_en, status, english_status, is_featured";
        if (published) {
            fields = en ? "id, slug, title_en AS title, cover_image, summary_en AS summary"
                    : "id, slug, title_zh AS title, cover_image, summary_zh AS summary";
        }
        var params = Map.of("pageSize", size, "offset", (long) (page - 1) * size,
                "category", category == null ? "" : category);
        String sql = "SELECT " + fields + from + " ORDER BY sort_order, id DESC LIMIT :pageSize OFFSET :offset";
        var named = new NamedParameterJdbcTemplate(jdbc);
        var items = published ? named.query(sql, params, PUBLIC) : named.query(sql, params, ADMIN);
        return ContentPage.from(items, page, size, () -> named.queryForObject("SELECT COUNT(*)" + from, params, Long.class));
    }
}

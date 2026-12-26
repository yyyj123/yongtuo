package com.yongtuo.site.product.query;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.yongtuo.site.attribute.AttributeDataType;
import com.yongtuo.site.attribute.AttributeDefinition;
import com.yongtuo.site.attribute.AttributeDefinitionMapper;
import com.yongtuo.site.attribute.AttributeStatus;
import com.yongtuo.site.content.ContentPage;
import com.yongtuo.site.product.Product;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductQueryService {
    private final ProductQueryMapper mapper;
    private final AttributeDefinitionMapper attributes;
    private final JdbcTemplate jdbc;
    private final PublicProductCompositionAssembler composition;

    public ProductQueryService(ProductQueryMapper mapper, AttributeDefinitionMapper attributes,
                               JdbcTemplate jdbc, PublicProductCompositionAssembler composition) {
        this.mapper = mapper;
        this.attributes = attributes;
        this.jdbc = jdbc;
        this.composition = composition;
    }

    @Transactional(readOnly = true)
    public PublicProductPage list(ProductFilter filter, Locale locale) {
        return list(filter, locale, null);
    }

    @Transactional(readOnly = true)
    public PublicProductPage list(ProductFilter filter, Locale locale, String keyword) {
        ResolvedProductQuery query = resolve(filter, locale, keyword);
        boolean english = isEnglish(locale);
        List<PublicProductDto> items = mapper.list(query).stream()
                .map(product -> PublicProductDtoFactory.summary(product, english)).toList();
        return PublicProductPage.from(items, filter.page(), filter.pageSize(), () -> mapper.count(query));
    }

    @Transactional(readOnly = true)
    public ContentPage<PublicProductCard> cards(ProductFilter filter, Locale locale, String keyword) {
        ResolvedProductQuery query = resolve(filter, locale, keyword);
        return ContentPage.from(mapper.cards(query), filter.page(), filter.pageSize(), () -> mapper.count(query));
    }

    @Transactional(readOnly = true)
    public PublicProductDto detail(String slug, Locale locale) {
        boolean english = isEnglish(locale);
        Product product = mapper.detail(slug, english);
        if (product == null) throw ProductQueryException.notFound();
        return PublicProductDtoFactory.complete(product, english,
                composition.assemble(product.getId(), product.getCategoryId(), english),
                jdbc.queryForObject("SELECT slug FROM product_category WHERE id = ?", String.class, product.getCategoryId()),
                jdbc.query("SELECT pi.image_url, pi.alt_zh, pi.alt_en FROM product_image pi LEFT JOIN media_file m ON m.id = pi.media_id "
                        + "WHERE pi.product_id = ? AND (pi.media_id IS NULL OR (m.deleted_at IS NULL AND m.status = 'ACTIVE')) ORDER BY pi.is_cover DESC, pi.sort_order, pi.id",
                        (rs, row) -> new PublicProductDto.Image(rs.getString("image_url"), rs.getString(english ? "alt_en" : "alt_zh")), product.getId()));
    }

    private ResolvedProductQuery resolve(ProductFilter filter, Locale locale, String keyword) {
        String term = keyword == null || keyword.isBlank() ? null : keyword.trim();
        if (term != null && term.length() > 200) throw ProductQueryException.invalidFilter();
        boolean newest = switch (filter.sort() == null ? "default" : filter.sort()) {
            case "default", "sortOrder", "sort_order" -> false;
            case "newest" -> true;
            default -> throw ProductQueryException.invalidFilter();
        };
        List<ResolvedProductQuery.Condition> conditions = new ArrayList<>();
        Map<String, AttributeDefinition> definitions = filterableDefinitions(filter.attributes().keySet());
        for (Map.Entry<String, List<String>> entry : filter.attributes().entrySet()) {
            AttributeDefinition definition = definitions.get(entry.getKey());
            if (definition == null) throw ProductQueryException.invalidFilter();
            boolean numeric = definition.getDataType() == AttributeDataType.NUMBER;
            boolean select = definition.getDataType() == AttributeDataType.SELECT
                    || definition.getDataType() == AttributeDataType.MULTI_SELECT;
            List<?> values;
            try {
                values = numeric ? entry.getValue().stream().map(BigDecimal::new).toList() : entry.getValue();
            } catch (NumberFormatException exception) {
                throw ProductQueryException.invalidFilter();
            }
            boolean fallbackFilterable = Boolean.TRUE.equals(definition.getIsGlobal())
                    && Boolean.TRUE.equals(definition.getDefaultFilterable());
            conditions.add(new ResolvedProductQuery.Condition(definition.getId(), numeric, select,
                    fallbackFilterable, values));
        }
        return new ResolvedProductQuery(filter.category(), List.copyOf(conditions), filter.pageSize(),
                (long) (filter.page() - 1) * filter.pageSize(), isEnglish(locale), newest, term);
    }

    private Map<String, AttributeDefinition> filterableDefinitions(Set<String> codes) {
        if (codes.isEmpty()) return Map.of();
        Map<String, AttributeDefinition> definitions = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        attributes.selectList(new LambdaQueryWrapper<AttributeDefinition>()
                .in(AttributeDefinition::getCode, codes)
                .eq(AttributeDefinition::getStatus, AttributeStatus.ACTIVE)
                .and(rule -> rule.eq(AttributeDefinition::getIsGlobal, true)
                        .eq(AttributeDefinition::getDefaultFilterable, true)
                        .or().exists("SELECT 1 FROM category_attribute ca "
                                + "WHERE ca.attribute_id = attribute_definition.id AND ca.is_filterable = 1")))
                .forEach(definition -> definitions.put(definition.getCode(), definition));
        return definitions;
    }

    private static boolean isEnglish(Locale locale) {
        return locale != null && Locale.ENGLISH.getLanguage().equalsIgnoreCase(locale.getLanguage());
    }

}

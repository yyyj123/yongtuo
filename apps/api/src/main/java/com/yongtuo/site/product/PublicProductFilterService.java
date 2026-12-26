package com.yongtuo.site.product;

import com.yongtuo.site.attribute.CategoryAttributeService;
import com.yongtuo.site.category.CategoryService;
import com.yongtuo.site.common.ApiResponse;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class PublicProductFilterService {
    private final CategoryService categories;
    private final CategoryAttributeService attributes;
    public PublicProductFilterService(CategoryService categories, CategoryAttributeService attributes) {
        this.categories = categories;
        this.attributes = attributes;
    }
    public record Option(String value, String label) {}
    public record Filter(String code, String name, String dataType, String unit, List<Option> options) {}
    private static String label(String value, String code) { return value == null || value.isBlank() ? code : value; }

    public ApiResponse<List<Filter>> filters(String category, Locale locale) {
        boolean en = locale != null && "en".equals(locale.getLanguage());
        var definitions = category == null || category.isBlank()
                ? attributes.globalFilters()
                : attributes.getCategoryAttributes(categories.getPublicBySlug(category, locale).id());
        return ApiResponse.success(definitions.stream().filter(a -> a.isFilterable())
                .map(a -> new Filter(a.code(), label(en ? a.nameEn() : a.nameZh(), a.code()), a.dataType().name(), a.unit(),
                        a.options().stream().map(o -> new Option(o.valueCode(),
                                label(en ? o.labelEn() : o.labelZh(), o.valueCode()))).toList()))
                .toList());
    }
}

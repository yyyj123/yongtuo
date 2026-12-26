package com.yongtuo.site.product.query;

import com.yongtuo.site.content.ContentPage;
import java.util.List;
import java.util.function.LongSupplier;

public record PublicProductPage(List<PublicProductDto> items, int page, int pageSize, long total, int totalPages) {
    public PublicProductPage {
        items = List.copyOf(items);
    }

    public static PublicProductPage from(List<PublicProductDto> items, int page, int pageSize, LongSupplier count) {
        var result = ContentPage.from(items, page, pageSize, count);
        return new PublicProductPage(result.items(), page, pageSize, result.total(), (int) result.totalPages());
    }
}

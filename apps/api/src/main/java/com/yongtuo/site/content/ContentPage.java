package com.yongtuo.site.content;

import java.util.List;
import java.util.function.LongSupplier;

public record ContentPage<T>(List<T> items, int page, int pageSize, long total, long totalPages) {
    public ContentPage { items = List.copyOf(items); }

    public static <T> ContentPage<T> from(List<T> items, int page, int pageSize, LongSupplier count) {
        // A partial page proves the total unless its offset is already past the last row.
        boolean knownTotal = items.size() < pageSize && (page == 1 || !items.isEmpty());
        long total = knownTotal ? (long) (page - 1) * pageSize + items.size() : count.getAsLong();
        return new ContentPage<>(items, page, pageSize, total, Math.ceilDiv(total, pageSize));
    }
}

package com.yongtuo.site.product;

/** Columns shown in the management table. Full descriptions stay on the detail endpoint. */
public record AdminProductRow(long id, long categoryId, String productCode, String nameZh,
                              EnglishStatus englishStatus, boolean isFeatured, int sortOrder, ProductStatus status) {}

package com.yongtuo.site.product;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record AdminProductStatusRequest(@Positive long categoryId, @NotNull ProductStatus expectedStatus,
                                        @NotNull ProductStatus status) {}

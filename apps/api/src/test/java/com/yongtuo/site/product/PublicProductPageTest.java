package com.yongtuo.site.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.yongtuo.site.product.query.PublicProductDto;
import com.yongtuo.site.product.query.PublicProductPage;
import java.util.List;
import java.util.function.LongSupplier;
import org.junit.jupiter.api.Test;

class PublicProductPageTest {
    @Test
    void skipsCountForPartialPagesAndEmptyFirstPage() {
        LongSupplier count = mock(LongSupplier.class);
        var items = List.of(mock(PublicProductDto.class));
        assertThat(PublicProductPage.from(List.of(), 1, 24, count).totalPages()).isZero();
        assertThat(PublicProductPage.from(items, 1, 24, count).total()).isOne();
        var lastPage = PublicProductPage.from(items, 3, 24, count);
        assertThat(lastPage.total()).isEqualTo(49);
        assertThat(lastPage.totalPages()).isEqualTo(3);
        verifyNoInteractions(count);
    }

    @Test
    void countsFullPagesAndEmptyPagesBeyondLastRow() {
        var first = PublicProductPage.from(List.of(mock(PublicProductDto.class)), 1, 1, () -> 3);
        assertThat(first.total()).isEqualTo(3);
        var pastEnd = PublicProductPage.from(List.of(), 4, 2, () -> 3);
        assertThat(pastEnd.total()).isEqualTo(3);
        assertThat(pastEnd.totalPages()).isEqualTo(2);
    }
}

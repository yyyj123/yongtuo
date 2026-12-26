package com.yongtuo.site.product;

import com.yongtuo.site.common.ApiResponse;
import com.yongtuo.site.content.ContentPage;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/products")
public class AdminProductController {
    private final ProductService service;

    public AdminProductController(ProductService service) { this.service = service; }

    @GetMapping
    public ApiResponse<List<ProductDto>> list() { return ApiResponse.success(service.getAdminList()); }

    @GetMapping("/counts")
    public ApiResponse<ProductCounts> counts() { return ApiResponse.success(service.getAdminCounts()); }

    @GetMapping("/options")
    public ApiResponse<List<AdminProductOption>> options() { return ApiResponse.success(service.getAdminOptions()); }

    @GetMapping("/page")
    public ApiResponse<ContentPage<AdminProductRow>> page(
            @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "24") int pageSize,
            @RequestParam(required = false) Long categoryId, @RequestParam(required = false) ProductStatus status,
            @RequestParam(required = false) String keyword) {
        return ApiResponse.success(service.getAdminPage(page, pageSize, categoryId, status, keyword));
    }

    @GetMapping("/{id}")
    public ApiResponse<ProductDto> detail(@PathVariable long id) {
        return ApiResponse.success(service.getAdminById(id).orElseThrow(ProductBusinessException::notFound));
    }

    @PostMapping
    public ApiResponse<ProductDto> create(@Valid @RequestBody AdminProductCreateRequest request) {
        return ApiResponse.success(service.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<ProductDto> update(@PathVariable long id,
                                           @Valid @RequestBody AdminProductUpdateRequest request) {
        return ApiResponse.success(service.update(id, request));
    }

    @PutMapping("/{id}/status")
    public ApiResponse<Void> changeStatus(@PathVariable long id, @Valid @RequestBody AdminProductStatusRequest request) {
        service.changeStatus(id, request);
        return ApiResponse.success(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable long id) {
        service.softDelete(id); return ApiResponse.success(null);
    }

    @PostMapping("/{id}/duplicate")
    public ApiResponse<ProductDto> duplicate(@PathVariable long id) {
        return ApiResponse.success(service.duplicate(id));
    }
}

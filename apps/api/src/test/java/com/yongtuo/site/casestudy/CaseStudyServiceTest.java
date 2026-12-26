package com.yongtuo.site.casestudy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

@SpringBootTest @AutoConfigureMockMvc @Testcontainers
class CaseStudyServiceTest {
    @Container static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.0.45");
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url",MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username",MYSQL::getUsername);
        registry.add("spring.datasource.password",MYSQL::getPassword);
    }
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired CaseStudyService service;
    long category, otherCategory, product, otherProduct;
    @BeforeEach void seed() {
        jdbc.update("DELETE FROM case_study");
        jdbc.update("DELETE FROM product");
        var categories = jdbc.queryForList("SELECT id FROM product_category WHERE status='ACTIVE' ORDER BY id LIMIT 2",Long.class);
        category=categories.get(0); otherCategory=categories.get(1);
        for (int i=1;i<=2;i++) jdbc.update("""
                INSERT INTO product(category_id,product_code,slug,name_zh,name_en,status,english_status)
                VALUES (?,?,?,'测试产品','Synthetic product','PUBLISHED','CONFIRMED')
                """,category,"SYNTHETIC-"+i,"synthetic-product-"+i);
        product=jdbc.queryForObject("SELECT id FROM product WHERE product_code='SYNTHETIC-1'",Long.class);
        otherProduct=jdbc.queryForObject("SELECT id FROM product WHERE product_code='SYNTHETIC-2'",Long.class);
    }
    @Test void linksMultipleProductsAndCategoriesAndReverseLookupHonorsVisibility() throws Exception {
        String created=mvc.perform(post("/api/v1/admin/cases").with(user("admin")).contentType("application/json")
                        .content(body("synthetic-case",false)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.productIds.length()").value(2))
                .andReturn().getResponse().getContentAsString();
        long id=((Number)JsonPath.read(created,"$.data.base.id")).longValue();
        mvc.perform(get("/api/v1/public/cases/synthetic-case").header("Accept-Language","en"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.products.length()").value(2))
                .andExpect(jsonPath("$.data.categories.length()").value(2));
        mvc.perform(get("/api/v1/public/products/synthetic-product-1").header("Accept-Language","en"))
                .andExpect(jsonPath("$.data.relatedCases[0].slug").value("synthetic-case"));
        mvc.perform(put("/api/v1/admin/cases/"+id).with(user("admin")).contentType("application/json")
                .content(body("synthetic-case",false).replace("CONFIRMED","AI_DRAFT")))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/products/synthetic-product-1").header("Accept-Language","en"))
                .andExpect(jsonPath("$.data.relatedCases.length()").value(0));
        mvc.perform(get("/api/v1/public/products/synthetic-product-1").header("Accept-Language","zh-CN"))
                .andExpect(jsonPath("$.data.relatedCases.length()").value(1));
        mvc.perform(delete("/api/v1/admin/cases/"+id).with(user("admin"))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/cases/synthetic-case")).andExpect(status().isNotFound());
    }
    @Test @Transactional
    void pageLoadsRelationsInBatchesPreservingOrderAndLanguageVisibility() throws Exception {
        mvc.perform(post("/api/v1/admin/cases").with(user("admin")).contentType("application/json")
                .content(body("first-case", false).replace("synthetic.jpg", "b.jpg\",\"https://example.com/a.jpg")))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/admin/cases").with(user("admin")).contentType("application/json")
                .content(body("second-case", false)
                        .replace("["+product+","+otherProduct+"]", "[]")
                        .replace("["+category+","+otherCategory+"]", "[]")
                        .replace("[\"https://example.com/synthetic.jpg\"]", "[]")))
                .andExpect(status().isOk());
        jdbc.update("UPDATE product SET english_status='AI_DRAFT' WHERE id=?", otherProduct);
        jdbc.update("UPDATE product SET sort_order=1 WHERE id=?", product);

        // The transaction keeps these counters and the repository queries on the same MySQL connection.
        long before = selects();
        var english = service.list(true, true, 1, 24);
        assertThat(selects() - before).isEqualTo(4);
        assertThat(english.total()).isEqualTo(2);
        var second = (PublicCaseStudy) english.items().getFirst();
        assertThat(second.slug()).isEqualTo("second-case");
        assertThat(second.products()).isEmpty();
        assertThat(second.categories()).isEmpty();
        assertThat(second.imageUrls()).isEmpty();
        var first = (PublicCaseStudy) english.items().getLast();
        assertThat(first.products()).extracting(PublicCaseStudy.Link::id).containsExactly(product);
        assertThat(first.categories()).hasSize(2);
        assertThat(first.imageUrls()).containsExactly("https://example.com/b.jpg", "https://example.com/a.jpg");
        var chinese = (PublicCaseStudy) service.list(true, false, 1, 24).items().getLast();
        assertThat(chinese.products()).extracting(PublicCaseStudy.Link::id).containsExactly(otherProduct, product);

        before = selects();
        var admin = service.list(false, false, 1, 24);
        assertThat(selects() - before).isEqualTo(4);
        assertThat(((CaseAdminDetail) admin.items().getFirst()).productIds()).isEmpty();
        assertThat(((CaseAdminDetail) admin.items().getLast()).productIds()).containsExactly(product, otherProduct);
        assertThat(((CaseAdminDetail) admin.items().getLast()).categoryIds()).containsExactly(category, otherCategory);
        assertThat(service.list(true, false, 2, 24).items()).isEmpty();
    }

    private long selects() {
        return jdbc.queryForObject("SHOW SESSION STATUS LIKE 'Com_select'", (rs, row) -> rs.getLong(2));
    }

    @Test @Transactional
    void compactCaseViewsUseTheSameOrderAndSkipRichTextAndRelations() throws Exception {
        for (var slug : new String[]{"first-case", "last-case"}) {
            mvc.perform(post("/api/v1/admin/cases").with(user("admin")).contentType("application/json")
                    .content(body(slug, false))).andExpect(status().isOk());
        }
        long before = selects();
        var page = service.list(true, true, 1, 24, true);
        assertThat(selects() - before).isOne();
        assertThat(page.total()).isEqualTo(2);
        mvc.perform(get("/api/v1/admin/cases").param("view","row").with(user("admin")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].id").isNumber())
                .andExpect(jsonPath("$.data.items[0].titleZh").value("测试案例"))
                .andExpect(jsonPath("$.data.items[0].status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.items[0].isFeatured").value(false))
                .andExpect(jsonPath("$.data.items[0].base").doesNotHaveJsonPath());
        mvc.perform(get("/api/v1/public/cases").param("view","card").param("pageSize","1").param("page","2")
                        .header("Accept-Language","en"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.items[0].slug").value("first-case"))
                .andExpect(jsonPath("$.data.items[0].title").value("Synthetic case"))
                .andExpect(jsonPath("$.data.items[0].products").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.data.items[0].content").doesNotHaveJsonPath());
        mvc.perform(get("/api/v1/public/cases").param("view","card").param("pageSize","101"))
                .andExpect(status().isBadRequest());
    }

    @Test void featuredLimitAndInvalidRelationsAreTransactional() throws Exception {
        for(int i=0;i<4;i++) mvc.perform(post("/api/v1/admin/cases").with(user("admin"))
                .contentType("application/json").content(body("synthetic-featured-"+i,true))).andExpect(status().isOk());
        mvc.perform(post("/api/v1/admin/cases").with(user("admin"))
                .contentType("application/json").content(body("synthetic-overflow",true))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/admin/cases").with(user("admin"))
                .contentType("application/json").content(body("synthetic-invalid",false)
                        .replace("\"productIds\":["+product+","+otherProduct+"]","\"productIds\":[999999999]")))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM case_study",Integer.class)).isEqualTo(4);
    }
    private String body(String slug, boolean featured) {
        return """
                {"slug":"%s","titleZh":"测试案例","titleEn":"Synthetic case","contentZh":"测试正文",
                "contentEn":"Synthetic body","languageMode":"BILINGUAL","englishStatus":"CONFIRMED",
                "status":"PUBLISHED","isFeatured":%s,"sortOrder":0,"productIds":[%d,%d],"categoryIds":[%d,%d],
                "imageUrls":["https://example.com/synthetic.jpg"]}
                """.formatted(slug,featured,product,otherProduct,category,otherCategory);
    }
}

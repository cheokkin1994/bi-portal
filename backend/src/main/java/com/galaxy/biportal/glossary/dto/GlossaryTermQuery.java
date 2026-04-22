package com.galaxy.biportal.glossary.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.util.List;

public record GlossaryTermQuery(
        String q,
        List<String> businessDomain,
        List<String> subModule,
        List<String> status,
        List<String> owner,
        @Pattern(regexp = "id|name|englishName|businessDomain|subModule|businessGroupCode|owner|status|createdAt|updatedAt", message = "invalid sortBy")
        String sortBy,
        @Pattern(regexp = "asc|desc", flags = Pattern.Flag.CASE_INSENSITIVE, message = "invalid sortOrder")
        String sortOrder,
        @Min(1)
        Integer page,
        @Min(1) @Max(100)
        Integer pageSize
) {
    public int pageOrDefault() {
        return page == null ? 1 : page;
    }

    public int pageSizeOrDefault() {
        return pageSize == null ? 10 : pageSize;
    }

    public String sortByOrDefault() {
        return sortBy == null ? "updatedAt" : sortBy;
    }

    public String sortOrderOrDefault() {
        return sortOrder == null ? "desc" : sortOrder.toLowerCase();
    }
}

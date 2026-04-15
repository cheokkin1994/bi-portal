package com.galaxy.biportal.glossary.dto;

import java.time.OffsetDateTime;

public record GlossaryTermListItem(
        Long id,
        String name,
        String englishName,
        String businessDomain,
        String subModule,
        String owner,
        String description,
        String formula,
        String sqlInfo,
        String status,
        String approvalStatus,
        OffsetDateTime updatedAt
) {
}

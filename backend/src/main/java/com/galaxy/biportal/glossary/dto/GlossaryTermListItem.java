package com.galaxy.biportal.glossary.dto;

import java.time.OffsetDateTime;

public record GlossaryTermListItem(
        Long id,
        String name,
        String englishName,
        long businessGroupId,
        String businessGroupCode,
        String businessGroupName,
        long domainId,
        String domainCode,
        String domainName,
        Long subModuleId,
        String subModuleCode,
        String subModuleName,
        String owner,
        String description,
        String formula,
        String sqlInfo,
        String status,
        String approvalStatus,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}

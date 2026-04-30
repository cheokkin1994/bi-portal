package com.galaxy.biportal.glossary.dto;

import java.time.OffsetDateTime;
import java.util.Objects;

/**
 * Glossary row for paginated listing.
 * <p>Implemented as an immutable class instead of a {@code record}: some JDK / IDE combinations incorrectly report
 * "Duplicate component … in record" for an otherwise valid record header.
 */
public final class GlossaryTermListItem {

    private final Long id;
    private final String name;
    private final String englishName;
    private final long businessGroupId;
    private final String businessGroupCode;
    private final String businessGroupName;
    private final long domainId;
    private final String domainCode;
    private final String domainName;
    private final Long subModuleId;
    private final String subModuleCode;
    private final String subModuleName;
    private final String owner;
    private final String description;
    private final String formula;
    private final String sqlInfo;
    private final String status;
    private final String approvalStatus;
    private final OffsetDateTime createdAt;
    private final OffsetDateTime updatedAt;

    public GlossaryTermListItem(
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
            OffsetDateTime updatedAt) {
        this.id = id;
        this.name = name;
        this.englishName = englishName;
        this.businessGroupId = businessGroupId;
        this.businessGroupCode = businessGroupCode;
        this.businessGroupName = businessGroupName;
        this.domainId = domainId;
        this.domainCode = domainCode;
        this.domainName = domainName;
        this.subModuleId = subModuleId;
        this.subModuleCode = subModuleCode;
        this.subModuleName = subModuleName;
        this.owner = owner;
        this.description = description;
        this.formula = formula;
        this.sqlInfo = sqlInfo;
        this.status = status;
        this.approvalStatus = approvalStatus;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEnglishName() {
        return englishName;
    }

    public long getBusinessGroupId() {
        return businessGroupId;
    }

    public String getBusinessGroupCode() {
        return businessGroupCode;
    }

    public String getBusinessGroupName() {
        return businessGroupName;
    }

    public long getDomainId() {
        return domainId;
    }

    public String getDomainCode() {
        return domainCode;
    }

    public String getDomainName() {
        return domainName;
    }

    public Long getSubModuleId() {
        return subModuleId;
    }

    public String getSubModuleCode() {
        return subModuleCode;
    }

    public String getSubModuleName() {
        return subModuleName;
    }

    public String getOwner() {
        return owner;
    }

    public String getDescription() {
        return description;
    }

    public String getFormula() {
        return formula;
    }

    public String getSqlInfo() {
        return sqlInfo;
    }

    public String getStatus() {
        return status;
    }

    public String getApprovalStatus() {
        return approvalStatus;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (o == null || getClass() != o.getClass()) {
            return false;
        }
        GlossaryTermListItem that = (GlossaryTermListItem) o;
        return businessGroupId == that.businessGroupId
                && domainId == that.domainId
                && Objects.equals(id, that.id)
                && Objects.equals(name, that.name)
                && Objects.equals(englishName, that.englishName)
                && Objects.equals(businessGroupCode, that.businessGroupCode)
                && Objects.equals(businessGroupName, that.businessGroupName)
                && Objects.equals(domainCode, that.domainCode)
                && Objects.equals(domainName, that.domainName)
                && Objects.equals(subModuleId, that.subModuleId)
                && Objects.equals(subModuleCode, that.subModuleCode)
                && Objects.equals(subModuleName, that.subModuleName)
                && Objects.equals(owner, that.owner)
                && Objects.equals(description, that.description)
                && Objects.equals(formula, that.formula)
                && Objects.equals(sqlInfo, that.sqlInfo)
                && Objects.equals(status, that.status)
                && Objects.equals(approvalStatus, that.approvalStatus)
                && Objects.equals(createdAt, that.createdAt)
                && Objects.equals(updatedAt, that.updatedAt);
    }

    @Override
    public int hashCode() {
        return Objects.hash(
                id,
                name,
                englishName,
                businessGroupId,
                businessGroupCode,
                businessGroupName,
                domainId,
                domainCode,
                domainName,
                subModuleId,
                subModuleCode,
                subModuleName,
                owner,
                description,
                formula,
                sqlInfo,
                status,
                approvalStatus,
                createdAt,
                updatedAt);
    }
}

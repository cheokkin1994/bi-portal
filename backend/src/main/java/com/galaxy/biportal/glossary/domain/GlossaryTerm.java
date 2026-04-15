package com.galaxy.biportal.glossary.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

@Entity
@Table(name = "glossary_terms")
public class GlossaryTerm {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "english_name", nullable = false, length = 200)
    private String englishName;

    @Column(name = "business_domain", nullable = false, length = 100)
    private String businessDomain;

    @Column(name = "sub_module", length = 120)
    private String subModule;

    @Column(columnDefinition = "text")
    private String description;

    @Column(columnDefinition = "text")
    private String formula;

    @Column(name = "sql_info", columnDefinition = "text")
    private String sqlInfo;

    @Column(nullable = false, length = 100)
    private String owner;

    @Column(nullable = false, length = 40)
    private String status;

    @Column(name = "approval_status", nullable = false, length = 40)
    private String approvalStatus;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEnglishName() {
        return englishName;
    }

    public String getBusinessDomain() {
        return businessDomain;
    }

    public String getSubModule() {
        return subModule;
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

    public String getOwner() {
        return owner;
    }

    public String getStatus() {
        return status;
    }

    public String getApprovalStatus() {
        return approvalStatus;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}

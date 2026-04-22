package com.galaxy.biportal.glossary.domain;

import com.galaxy.biportal.access.domain.BusinessGroup;
import com.galaxy.biportal.access.domain.BusinessGroupDomain;
import com.galaxy.biportal.access.domain.BusinessGroupSubModule;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * Glossary metric: scoped to a {@link BusinessGroup}, always under a {@link BusinessGroupDomain};
 * {@link BusinessGroupSubModule} is optional.
 */
@Entity
@Table(name = "glossary_terms")
public class GlossaryTerm {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "business_group_id", nullable = false)
    private BusinessGroup businessGroup;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "domain_id", nullable = false)
    private BusinessGroupDomain domain;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sub_module_id")
    private BusinessGroupSubModule subModule;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "english_name", nullable = false, length = 200)
    private String englishName;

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

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Long getId() {
        return id;
    }

    public BusinessGroup getBusinessGroup() {
        return businessGroup;
    }

    public BusinessGroupDomain getDomain() {
        return domain;
    }

    public BusinessGroupSubModule getSubModule() {
        return subModule;
    }

    public String getName() {
        return name;
    }

    public String getEnglishName() {
        return englishName;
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

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}

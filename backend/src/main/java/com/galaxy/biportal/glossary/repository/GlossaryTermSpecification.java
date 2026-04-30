package com.galaxy.biportal.glossary.repository;

import com.galaxy.biportal.access.domain.BusinessGroupDomain;
import com.galaxy.biportal.access.domain.BusinessGroupSubModule;
import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import com.galaxy.biportal.glossary.dto.GlossaryTermQuery;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

public final class GlossaryTermSpecification {

    private GlossaryTermSpecification() {
    }

    public static Specification<GlossaryTerm> byQuery(GlossaryTermQuery query) {
        return (root, cq, cb) -> {
            cq.distinct(true);
            Join<GlossaryTerm, BusinessGroupDomain> domainJoin = root.join("domain", JoinType.INNER);
            Join<GlossaryTerm, BusinessGroupSubModule> subJoin = root.join("subModule", JoinType.LEFT);

            List<Predicate> predicates = new ArrayList<>();

            if (StringUtils.hasText(query.q())) {
                String keyword = "%" + query.q().trim().toLowerCase() + "%";
                predicates.add(
                        cb.or(
                                cb.like(cb.lower(root.get("name")), keyword),
                                cb.like(cb.lower(root.get("englishName")), keyword),
                                cb.like(cb.lower(root.get("description")), keyword),
                                cb.like(cb.lower(root.get("formula")), keyword),
                                cb.like(cb.lower(root.get("sqlInfo")), keyword)
                        )
                );
            }

            List<String> domainCodes = distinctNonBlank(query.businessDomain());
            if (!domainCodes.isEmpty()) {
                predicates.add(domainJoin.get("code").in(domainCodes));
            }
            List<String> subModuleCodes = distinctNonBlank(query.subModule());
            if (!subModuleCodes.isEmpty()) {
                predicates.add(subJoin.get("code").in(subModuleCodes));
            }
            List<String> statuses = distinctNonBlank(query.status());
            if (!statuses.isEmpty()) {
                predicates.add(root.get("status").in(statuses));
            }
            List<String> owners = distinctNonBlank(query.owner());
            if (!owners.isEmpty()) {
                predicates.add(root.get("owner").in(owners));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private static List<String> distinctNonBlank(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        Set<String> out = new LinkedHashSet<>();
        for (String s : raw) {
            if (StringUtils.hasText(s)) {
                out.add(s.trim());
            }
        }
        return List.copyOf(out);
    }
}

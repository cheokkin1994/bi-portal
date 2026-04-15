package com.galaxy.biportal.glossary.repository;

import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import com.galaxy.biportal.glossary.dto.GlossaryTermQuery;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

public final class GlossaryTermSpecification {

    private GlossaryTermSpecification() {
    }

    public static Specification<GlossaryTerm> byQuery(GlossaryTermQuery query) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (StringUtils.hasText(query.q())) {
                String keyword = "%" + query.q().trim().toLowerCase() + "%";
                predicates.add(
                        cb.or(
                                cb.like(cb.lower(root.get("name")), keyword),
                                cb.like(cb.lower(root.get("englishName")), keyword)
                        )
                );
            }

            if (StringUtils.hasText(query.businessDomain())) {
                predicates.add(cb.equal(root.get("businessDomain"), query.businessDomain()));
            }
            if (StringUtils.hasText(query.status())) {
                predicates.add(cb.equal(root.get("status"), query.status()));
            }
            if (StringUtils.hasText(query.owner())) {
                predicates.add(cb.equal(root.get("owner"), query.owner()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}

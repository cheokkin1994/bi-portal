package com.galaxy.biportal.glossary.repository;

import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface GlossaryTermRepository extends JpaRepository<GlossaryTerm, Long>, JpaSpecificationExecutor<GlossaryTerm> {
}

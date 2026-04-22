package com.galaxy.biportal.glossary.repository;

import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GlossaryTermRepository extends JpaRepository<GlossaryTerm, Long>, JpaSpecificationExecutor<GlossaryTerm> {

    @EntityGraph(attributePaths = {"businessGroup", "domain", "subModule"})
    Page<GlossaryTerm> findAll(Specification<GlossaryTerm> spec, Pageable pageable);

    @Query("""
            select distinct d.code
            from GlossaryTerm g
            join g.domain d
            order by d.code
            """)
    List<String> findDistinctDomainCodes(Pageable pageable);

    @Query("""
            select distinct d.code
            from GlossaryTerm g
            join g.domain d
            where (:q is null or :q = '' or lower(d.code) like concat('%', lower(:q), '%')
                or lower(d.name) like concat('%', lower(:q), '%'))
            order by d.code
            """)
    List<String> searchDomainCodes(@Param("q") String q, Pageable pageable);

    @Query("""
            select distinct s.code
            from GlossaryTerm g
            join g.subModule s
            where s is not null
            order by s.code
            """)
    List<String> findDistinctSubModuleCodes(Pageable pageable);

    @Query("""
            select distinct s.code
            from GlossaryTerm g
            join g.subModule s
            where s is not null
              and (:q is null or :q = '' or lower(s.code) like concat('%', lower(:q), '%')
                or lower(s.name) like concat('%', lower(:q), '%'))
            order by s.code
            """)
    List<String> searchSubModuleCodes(@Param("q") String q, Pageable pageable);

    @Query("""
            select distinct g.owner
            from GlossaryTerm g
            where g.owner is not null and g.owner <> ''
            order by g.owner
            """)
    List<String> findDistinctOwners(Pageable pageable);

    @Query("""
            select distinct g.owner
            from GlossaryTerm g
            where g.owner is not null and g.owner <> ''
              and (:q is null or :q = '' or lower(g.owner) like concat('%', lower(:q), '%'))
            order by g.owner
            """)
    List<String> searchOwners(@Param("q") String q, Pageable pageable);
}

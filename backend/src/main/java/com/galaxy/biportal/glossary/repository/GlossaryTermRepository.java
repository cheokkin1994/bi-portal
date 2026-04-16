package com.galaxy.biportal.glossary.repository;

import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;

public interface GlossaryTermRepository extends JpaRepository<GlossaryTerm, Long>, JpaSpecificationExecutor<GlossaryTerm> {

    @Query("""
            select distinct g.businessDomain
            from GlossaryTerm g
            where g.businessDomain is not null and g.businessDomain <> ''
            order by g.businessDomain
            """)
    List<String> findDistinctBusinessDomains(Pageable pageable);

    @Query("""
            select distinct g.businessDomain
            from GlossaryTerm g
            where g.businessDomain is not null and g.businessDomain <> ''
              and (:q is null or :q = '' or lower(g.businessDomain) like concat('%', lower(:q), '%'))
            order by g.businessDomain
            """)
    List<String> searchBusinessDomains(@Param("q") String q, Pageable pageable);

    @Query("""
            select distinct g.subModule
            from GlossaryTerm g
            where g.subModule is not null and g.subModule <> ''
            order by g.subModule
            """)
    List<String> findDistinctSubModules(Pageable pageable);

    @Query("""
            select distinct g.subModule
            from GlossaryTerm g
            where g.subModule is not null and g.subModule <> ''
              and (:q is null or :q = '' or lower(g.subModule) like concat('%', lower(:q), '%'))
            order by g.subModule
            """)
    List<String> searchSubModules(@Param("q") String q, Pageable pageable);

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

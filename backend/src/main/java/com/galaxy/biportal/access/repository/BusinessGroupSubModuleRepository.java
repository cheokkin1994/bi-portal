package com.galaxy.biportal.access.repository;

import com.galaxy.biportal.access.domain.BusinessGroupSubModule;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BusinessGroupSubModuleRepository extends JpaRepository<BusinessGroupSubModule, Long> {

    @Query(
            "select distinct sm from BusinessGroupSubModule sm left join fetch sm.proposedBy join sm.domain dom where dom.id = :domainId order by sm.name asc")
    List<BusinessGroupSubModule> findByDomainIdWithProposerOrderByNameAsc(@Param("domainId") long domainId);

    Optional<BusinessGroupSubModule> findByIdAndDomain_Id(long id, long domainId);

    @Query(
            "select sm from BusinessGroupSubModule sm join sm.domain d where sm.id = :id and d.businessGroup.id = :groupId")
    Optional<BusinessGroupSubModule> findByIdAndGroupId(@Param("id") long id, @Param("groupId") long groupId);

    boolean existsByDomain_IdAndCode(long domainId, String code);
}

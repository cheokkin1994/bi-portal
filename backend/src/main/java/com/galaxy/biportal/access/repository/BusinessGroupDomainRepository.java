package com.galaxy.biportal.access.repository;

import com.galaxy.biportal.access.domain.BusinessGroupDomain;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BusinessGroupDomainRepository extends JpaRepository<BusinessGroupDomain, Long> {

    @Query(
            "select distinct d from BusinessGroupDomain d left join fetch d.proposedBy where d.businessGroup.id = :gid order by d.name asc")
    List<BusinessGroupDomain> findByGroupIdWithProposerOrderByNameAsc(@Param("gid") long groupId);

    Optional<BusinessGroupDomain> findByIdAndBusinessGroup_Id(long id, long groupId);

    boolean existsByBusinessGroup_IdAndCode(long groupId, String code);
}

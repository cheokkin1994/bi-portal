package com.galaxy.biportal.access.repository;

import com.galaxy.biportal.access.domain.BusinessGroup;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BusinessGroupRepository extends JpaRepository<BusinessGroup, Long> {

    boolean existsByCode(String code);

    Optional<BusinessGroup> findByCode(String code);

    @Query("""
            select distinct g from BusinessGroup g
            left join fetch g.createdBy
            left join fetch g.owner
            """)
    List<BusinessGroup> findAllWithCreatedByAndOwner();
}

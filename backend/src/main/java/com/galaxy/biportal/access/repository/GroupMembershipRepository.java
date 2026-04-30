package com.galaxy.biportal.access.repository;

import com.galaxy.biportal.access.domain.GroupMembership;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GroupMembershipRepository extends JpaRepository<GroupMembership, Long> {

    @Query("select m from GroupMembership m join fetch m.user where m.group.id = :groupId order by m.user.username")
    List<GroupMembership> findAllByGroupIdWithUser(@Param("groupId") Long groupId);

    Optional<GroupMembership> findByGroup_IdAndUser_Id(Long groupId, Long userId);

    void deleteByGroup_IdAndUser_Id(Long groupId, Long userId);
}

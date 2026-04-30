package com.galaxy.biportal.access.controller;

import com.galaxy.biportal.access.dto.AccessDtos.CreateGroupRequest;
import com.galaxy.biportal.access.dto.AccessDtos.CreateUserRequest;
import com.galaxy.biportal.access.dto.AccessDtos.AuditEventRow;
import com.galaxy.biportal.access.dto.AccessDtos.GroupSummary;
import com.galaxy.biportal.access.dto.AccessDtos.MemberRow;
import com.galaxy.biportal.access.dto.AccessDtos.PutGroupPlatformRequest;
import com.galaxy.biportal.access.dto.AccessDtos.PutMemberRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateGroupRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateUserRequest;
import com.galaxy.biportal.access.dto.AccessDtos.BusinessDomainRow;
import com.galaxy.biportal.access.dto.AccessDtos.BusinessSubModuleRow;
import com.galaxy.biportal.access.dto.AccessDtos.CreateBusinessDomainRequest;
import com.galaxy.biportal.access.dto.AccessDtos.CreateBusinessSubModuleRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateBusinessDomainRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateBusinessSubModuleRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UserSummary;
import com.galaxy.biportal.audit.AuditQueryService;
import com.galaxy.biportal.access.service.AccessAdminService;
import com.galaxy.biportal.access.service.GroupDomainService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/access")
public class AccessAdminController {

    private final AccessAdminService accessAdminService;
    private final GroupDomainService groupDomainService;
    private final AuditQueryService auditQueryService;

    public AccessAdminController(
            AccessAdminService accessAdminService,
            GroupDomainService groupDomainService,
            AuditQueryService auditQueryService) {
        this.accessAdminService = accessAdminService;
        this.groupDomainService = groupDomainService;
        this.auditQueryService = auditQueryService;
    }

    @GetMapping("/groups")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public List<GroupSummary> groups() {
        return accessAdminService.listGroups();
    }

    /** Profile fields (name, description only). Owner is maintained by a separate admin flow. */
    @PutMapping("/groups/{groupId}/profile")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public GroupSummary putGroupProfile(@PathVariable long groupId, @Valid @RequestBody UpdateGroupRequest body) {
        return accessAdminService.updateGroup(groupId, body);
    }

    /** Platform admin: create a business group (unique {@code code}). */
    @PostMapping("/groups")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    @ResponseStatus(HttpStatus.CREATED)
    public GroupSummary postGroup(@Valid @RequestBody CreateGroupRequest body) {
        return accessAdminService.createGroup(body);
    }

    /** Platform admin: name, description, designated owner. */
    @PutMapping("/groups/{groupId}/platform")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    public GroupSummary putGroupPlatform(@PathVariable long groupId, @Valid @RequestBody PutGroupPlatformRequest body) {
        return accessAdminService.updateGroupPlatform(groupId, body);
    }

    @DeleteMapping("/groups/{groupId}")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGroup(@PathVariable long groupId) {
        accessAdminService.deleteGroup(groupId);
    }

    @GetMapping("/users")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    public List<UserSummary> users() {
        return accessAdminService.listUsers();
    }

    @PostMapping("/users")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummary createUser(@Valid @RequestBody CreateUserRequest body) {
        return accessAdminService.createUser(body);
    }

    @PutMapping("/users/{userId}")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    public UserSummary putUser(@PathVariable long userId, @Valid @RequestBody UpdateUserRequest body) {
        return accessAdminService.updateUser(userId, body);
    }

    /** Owner-managed registry: business domains under this group. */
    @GetMapping("/groups/{groupId}/domains")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public List<BusinessDomainRow> listDomains(@PathVariable long groupId) {
        return groupDomainService.listDomains(groupId);
    }

    @PostMapping("/groups/{groupId}/domains")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    @ResponseStatus(HttpStatus.CREATED)
    public BusinessDomainRow postDomain(@PathVariable long groupId, @Valid @RequestBody CreateBusinessDomainRequest body) {
        return groupDomainService.createDomain(groupId, body);
    }

    @PutMapping("/groups/{groupId}/domains/{domainId}")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public BusinessDomainRow putDomain(
            @PathVariable long groupId,
            @PathVariable long domainId,
            @Valid @RequestBody UpdateBusinessDomainRequest body) {
        return groupDomainService.updateDomain(groupId, domainId, body);
    }

    @DeleteMapping("/groups/{groupId}/domains/{domainId}")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDomain(@PathVariable long groupId, @PathVariable long domainId) {
        groupDomainService.deleteDomain(groupId, domainId);
    }

    @GetMapping("/groups/{groupId}/domains/{domainId}/sub-modules")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public List<BusinessSubModuleRow> listSubModules(@PathVariable long groupId, @PathVariable long domainId) {
        return groupDomainService.listSubModules(groupId, domainId);
    }

    @PostMapping("/groups/{groupId}/domains/{domainId}/sub-modules")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    @ResponseStatus(HttpStatus.CREATED)
    public BusinessSubModuleRow postSubModule(
            @PathVariable long groupId,
            @PathVariable long domainId,
            @Valid @RequestBody CreateBusinessSubModuleRequest body) {
        return groupDomainService.createSubModule(groupId, domainId, body);
    }

    @PutMapping("/groups/{groupId}/sub-modules/{subModuleId}")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public BusinessSubModuleRow putSubModule(
            @PathVariable long groupId,
            @PathVariable long subModuleId,
            @Valid @RequestBody UpdateBusinessSubModuleRequest body) {
        return groupDomainService.updateSubModule(groupId, subModuleId, body);
    }

    @DeleteMapping("/groups/{groupId}/sub-modules/{subModuleId}")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSubModule(@PathVariable long groupId, @PathVariable long subModuleId) {
        groupDomainService.deleteSubModule(groupId, subModuleId);
    }

    @GetMapping("/groups/{groupId}/members")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public List<MemberRow> members(@PathVariable long groupId) {
        return accessAdminService.listMembers(groupId);
    }

    @PutMapping("/groups/{groupId}/members")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    public MemberRow putMember(@PathVariable long groupId, @Valid @RequestBody PutMemberRequest body) {
        return accessAdminService.upsertMember(groupId, body.userId(), body.role());
    }

    @DeleteMapping("/groups/{groupId}/members/{userId}")
    @PreAuthorize("@biportalAuthz.authenticatedOrLegacyOpen()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMember(@PathVariable long groupId, @PathVariable long userId) {
        accessAdminService.removeMember(groupId, userId);
    }

    /** Platform admin: read recent audit events. */
    @GetMapping("/audit-events")
    @PreAuthorize("@biportalAuthz.platformAdminOrLegacyOpen()")
    public List<AuditEventRow> auditEvents(
            @RequestParam(name = "limit", defaultValue = "200") int limit,
            @RequestParam(name = "q", required = false) String q) {
        return auditQueryService.listRecent(limit, q);
    }
}

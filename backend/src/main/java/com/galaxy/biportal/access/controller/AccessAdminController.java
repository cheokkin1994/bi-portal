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
import com.galaxy.biportal.access.dto.AccessDtos.UserSummary;
import com.galaxy.biportal.audit.AuditQueryService;
import com.galaxy.biportal.access.service.AccessAdminService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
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
    private final AuditQueryService auditQueryService;

    public AccessAdminController(AccessAdminService accessAdminService, AuditQueryService auditQueryService) {
        this.accessAdminService = accessAdminService;
        this.auditQueryService = auditQueryService;
    }

    @GetMapping("/groups")
    public List<GroupSummary> groups() {
        return accessAdminService.listGroups();
    }

    /** Profile fields (name, description only). Owner is maintained by a separate admin flow. */
    @PutMapping("/groups/{groupId}/profile")
    public GroupSummary putGroupProfile(@PathVariable long groupId, @Valid @RequestBody UpdateGroupRequest body) {
        return accessAdminService.updateGroup(groupId, body);
    }

    /** Platform admin: create a business group (unique {@code code}). */
    @PostMapping("/groups")
    @ResponseStatus(HttpStatus.CREATED)
    public GroupSummary postGroup(@Valid @RequestBody CreateGroupRequest body) {
        return accessAdminService.createGroup(body);
    }

    /** Platform admin: name, description, designated owner. */
    @PutMapping("/groups/{groupId}/platform")
    public GroupSummary putGroupPlatform(@PathVariable long groupId, @Valid @RequestBody PutGroupPlatformRequest body) {
        return accessAdminService.updateGroupPlatform(groupId, body);
    }

    @DeleteMapping("/groups/{groupId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGroup(@PathVariable long groupId) {
        accessAdminService.deleteGroup(groupId);
    }

    @GetMapping("/users")
    public List<UserSummary> users() {
        return accessAdminService.listUsers();
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummary createUser(@Valid @RequestBody CreateUserRequest body) {
        return accessAdminService.createUser(body);
    }

    @PutMapping("/users/{userId}")
    public UserSummary putUser(@PathVariable long userId, @Valid @RequestBody UpdateUserRequest body) {
        return accessAdminService.updateUser(userId, body);
    }

    @GetMapping("/groups/{groupId}/members")
    public List<MemberRow> members(@PathVariable long groupId) {
        return accessAdminService.listMembers(groupId);
    }

    @PutMapping("/groups/{groupId}/members")
    public MemberRow putMember(@PathVariable long groupId, @Valid @RequestBody PutMemberRequest body) {
        return accessAdminService.upsertMember(groupId, body.userId(), body.role());
    }

    @DeleteMapping("/groups/{groupId}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMember(@PathVariable long groupId, @PathVariable long userId) {
        accessAdminService.removeMember(groupId, userId);
    }

    /** Platform admin: read recent audit events. */
    @GetMapping("/audit-events")
    public List<AuditEventRow> auditEvents(
            @RequestParam(name = "limit", defaultValue = "200") int limit,
            @RequestParam(name = "q", required = false) String q) {
        return auditQueryService.listRecent(limit, q);
    }
}

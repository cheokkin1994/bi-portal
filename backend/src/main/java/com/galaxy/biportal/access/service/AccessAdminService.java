package com.galaxy.biportal.access.service;

import com.galaxy.biportal.access.domain.AppUser;
import com.galaxy.biportal.access.domain.BusinessGroup;
import com.galaxy.biportal.access.domain.IdentityProviderKind;
import com.galaxy.biportal.access.domain.GroupMembership;
import com.galaxy.biportal.access.domain.GroupMembershipRole;
import com.galaxy.biportal.access.dto.AccessDtos.CreateGroupRequest;
import com.galaxy.biportal.access.dto.AccessDtos.CreateUserRequest;
import com.galaxy.biportal.access.dto.AccessDtos.GroupSummary;
import com.galaxy.biportal.access.dto.AccessDtos.PutGroupPlatformRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateGroupRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateUserRequest;
import com.galaxy.biportal.access.dto.AccessDtos.MemberRow;
import com.galaxy.biportal.access.dto.AccessDtos.PutMeContactRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UserSummary;
import com.galaxy.biportal.access.repository.AppUserRepository;
import com.galaxy.biportal.access.repository.BusinessGroupRepository;
import com.galaxy.biportal.access.repository.GroupMembershipRepository;
import com.galaxy.biportal.audit.AuditService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccessAdminService {

    private static final Logger log = LoggerFactory.getLogger(AccessAdminService.class);

    private final BusinessGroupRepository businessGroupRepository;
    private final AppUserRepository appUserRepository;
    private final GroupMembershipRepository groupMembershipRepository;
    private final AuditService auditService;

    public AccessAdminService(
            BusinessGroupRepository businessGroupRepository,
            AppUserRepository appUserRepository,
            GroupMembershipRepository groupMembershipRepository,
            AuditService auditService) {
        this.businessGroupRepository = businessGroupRepository;
        this.appUserRepository = appUserRepository;
        this.groupMembershipRepository = groupMembershipRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<GroupSummary> listGroups() {
        return businessGroupRepository.findAllWithOwner().stream()
                .map(this::toGroupSummary)
                .toList();
    }

    @Transactional
    public GroupSummary updateGroup(long groupId, UpdateGroupRequest req) {
        log.info("service updateGroup groupId={}", groupId);
        BusinessGroup g = ensureGroup(groupId);
        String beforeName = g.getName();
        String beforeDesc = g.getDescription();
        g.setName(req.name().trim());
        String desc = req.description();
        g.setDescription(desc == null || desc.isBlank() ? null : desc.trim());
        g = businessGroupRepository.save(g);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("beforeName", beforeName);
        d.put("afterName", g.getName());
        d.put("beforeDescription", beforeDesc);
        d.put("afterDescription", g.getDescription());
        auditService.record("BG_PROFILE_UPDATE", "business_group", g.getId(), "Updated group profile", d);
        return toGroupSummary(g);
    }

    /** Platform admin: name, description, designated owner. */
    @Transactional
    public GroupSummary updateGroupPlatform(long groupId, PutGroupPlatformRequest req) {
        log.info("service updateGroupPlatform groupId={}", groupId);
        BusinessGroup g = ensureGroup(groupId);
        String beforeName = g.getName();
        String beforeDesc = g.getDescription();
        Long beforeOwner = g.getOwner() != null ? g.getOwner().getId() : null;
        g.setName(req.name().trim());
        String desc = req.description();
        g.setDescription(desc == null || desc.isBlank() ? null : desc.trim());
        applyOwner(g, req.ownerUserId());
        g = businessGroupRepository.save(g);
        Long afterOwner = g.getOwner() != null ? g.getOwner().getId() : null;
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("beforeName", beforeName);
        d.put("afterName", g.getName());
        d.put("beforeDescription", beforeDesc);
        d.put("afterDescription", g.getDescription());
        d.put("beforeOwnerUserId", beforeOwner);
        d.put("afterOwnerUserId", afterOwner);
        auditService.record("BG_PLATFORM_UPDATE", "business_group", g.getId(), "Updated group (platform admin)", d);
        return toGroupSummary(g);
    }

    @Transactional
    public GroupSummary createGroup(CreateGroupRequest req) {
        log.info("service createGroup code={}", req.code());
        String code = normalizeGroupCode(req.code());
        if (businessGroupRepository.existsByCode(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "group code already exists");
        }
        var g = new BusinessGroup();
        g.setCode(code);
        g.setName(req.name().trim());
        String desc = req.description();
        g.setDescription(desc == null || desc.isBlank() ? null : desc.trim());
        applyOwner(g, req.ownerUserId());
        g = businessGroupRepository.save(g);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("code", g.getCode());
        d.put("name", g.getName());
        d.put("ownerUserId", g.getOwner() != null ? g.getOwner().getId() : null);
        auditService.record("BG_CREATE", "business_group", g.getId(), "Created business group", d);
        return toGroupSummary(g);
    }

    @Transactional
    public void deleteGroup(long groupId) {
        log.info("service deleteGroup groupId={}", groupId);
        BusinessGroup g = ensureGroup(groupId);
        String label = g.getName() + " (" + g.getCode() + ")";
        businessGroupRepository.delete(g);
        auditService.record("BG_DELETE", "business_group", groupId, "Deleted business group: " + label);
    }

    @Transactional
    public UserSummary updateUser(long userId, UpdateUserRequest req) {
        log.info("service updateUser userId={}", userId);
        AppUser u = appUserRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user not found"));
        String beforeDisplay = u.getDisplayName();
        String beforeEmail = u.getEmail();
        boolean beforeAdmin = u.isGlobalAdmin();
        u.setDisplayName(req.displayName().trim());
        String email = normalizeEmail(req.email());
        if (email != null && !isReasonableEmail(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid email");
        }
        u.setEmail(email);
        u.setGlobalAdmin(Boolean.TRUE.equals(req.globalAdmin()));
        u = appUserRepository.save(u);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("beforeDisplayName", beforeDisplay);
        d.put("afterDisplayName", u.getDisplayName());
        d.put("beforeEmail", beforeEmail);
        d.put("afterEmail", u.getEmail());
        d.put("beforeGlobalAdmin", beforeAdmin);
        d.put("afterGlobalAdmin", u.isGlobalAdmin());
        auditService.record("USER_UPDATE", "app_user", u.getId(), "Updated user", d);
        return new UserSummary(
                u.getId(),
                u.getUsername(),
                u.getDisplayName(),
                u.isGlobalAdmin(),
                u.getEmail(),
                u.getIdentityProvider(),
                u.getExternalSubject(),
                u.getExternalTenantId());
    }

    @Transactional
    public void updateSelfContactEmail(long userId, PutMeContactRequest req) {
        log.info("service updateSelfContactEmail userId={}", userId);
        AppUser u = appUserRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user not found"));
        String email = normalizeEmail(req.email());
        if (email != null && !isReasonableEmail(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid email");
        }
        String before = u.getEmail();
        u.setEmail(email);
        appUserRepository.save(u);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("beforeEmail", before);
        d.put("afterEmail", u.getEmail());
        auditService.record("USER_SELF_EMAIL", "app_user", u.getId(), "Updated own contact email", d);
    }

    private GroupSummary toGroupSummary(BusinessGroup g) {
        return new GroupSummary(
                g.getId(),
                g.getCode(),
                g.getName(),
                g.getDescription(),
                g.getOwner() != null ? g.getOwner().getId() : null,
                g.getOwner() != null ? g.getOwner().getDisplayName() : null,
                g.getCreatedAt(),
                g.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public List<UserSummary> listUsers() {
        log.debug("service listUsers");
        return appUserRepository.findAll().stream()
                .map(u -> new UserSummary(
                        u.getId(),
                        u.getUsername(),
                        u.getDisplayName(),
                        u.isGlobalAdmin(),
                        u.getEmail(),
                        u.getIdentityProvider(),
                        u.getExternalSubject(),
                        u.getExternalTenantId()))
                .toList();
    }

    @Transactional
    public UserSummary createUser(CreateUserRequest req) {
        log.info("service createUser username={}", req.username());
        String username = req.username().trim();
        if (appUserRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "username already exists");
        }
        String email = normalizeEmail(req.email());
        if (email != null && !isReasonableEmail(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid email");
        }
        var user = new AppUser();
        user.setUsername(username);
        user.setDisplayName(req.displayName().trim());
        user.setGlobalAdmin(Boolean.TRUE.equals(req.globalAdmin()));
        user.setEmail(email);
        user.setIdentityProvider(IdentityProviderKind.LOCAL);
        user = appUserRepository.save(user);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("username", user.getUsername());
        d.put("displayName", user.getDisplayName());
        d.put("globalAdmin", user.isGlobalAdmin());
        auditService.record("USER_CREATE", "app_user", user.getId(), "Created user", d);
        return new UserSummary(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.isGlobalAdmin(),
                user.getEmail(),
                user.getIdentityProvider(),
                user.getExternalSubject(),
                user.getExternalTenantId());
    }

    @Transactional(readOnly = true)
    public List<MemberRow> listMembers(long groupId) {
        log.debug("service listMembers groupId={}", groupId);
        ensureGroup(groupId);
        return groupMembershipRepository.findAllByGroupIdWithUser(groupId).stream()
                .map(m -> new MemberRow(
                        m.getId(),
                        m.getUser().getId(),
                        m.getUser().getUsername(),
                        m.getUser().getDisplayName(),
                        m.getRole().name(),
                        m.getUser().isGlobalAdmin()))
                .toList();
    }

    @Transactional
    public MemberRow upsertMember(long groupId, long userId, String roleRaw) {
        log.info("service upsertMember groupId={} userId={} role={}", groupId, userId, roleRaw);
        if (roleRaw != null && "VIEWER".equalsIgnoreCase(roleRaw.trim())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "VIEWER is not a business-group role: view access is default for everyone; "
                            + "use BUSINESS_GROUP_OWNER or BUSINESS_GROUP_ANALYST, or remove the membership");
        }
        BusinessGroup group = ensureGroup(groupId);
        AppUser user = appUserRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user not found"));
        // Membership in IM is Analyst-only. Designated owner is set on the group (Platform admin), not via this API.
        GroupMembershipRole role = parseMemberRoleForUpsert(roleRaw);
        GroupMembership m = groupMembershipRepository
                .findByGroup_IdAndUser_Id(groupId, userId)
                .orElseGet(GroupMembership::new);
        String beforeRole = m.getId() != null ? m.getRole().name() : null;
        m.setGroup(group);
        m.setUser(user);
        m.setRole(role);
        m = groupMembershipRepository.save(m);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("groupId", groupId);
        d.put("userId", userId);
        d.put("beforeRole", beforeRole);
        d.put("afterRole", m.getRole().name());
        auditService.record("BG_MEMBER_UPSERT", "group_membership", m.getId(), "Upserted business group member", d);
        return new MemberRow(
                m.getId(),
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                m.getRole().name(),
                user.isGlobalAdmin());
    }

    @Transactional
    public void removeMember(long groupId, long userId) {
        log.info("service removeMember groupId={} userId={}", groupId, userId);
        ensureGroup(groupId);
        var existing = groupMembershipRepository.findByGroup_IdAndUser_Id(groupId, userId);
        if (existing.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "membership not found");
        }
        groupMembershipRepository.deleteByGroup_IdAndUser_Id(groupId, userId);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("groupId", groupId);
        d.put("userId", userId);
        d.put("beforeRole", existing.get().getRole().name());
        auditService.record("BG_MEMBER_REMOVE", "group_membership", existing.get().getId(), "Removed business group member", d);
    }

    private BusinessGroup ensureGroup(long groupId) {
        return businessGroupRepository
                .findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "group not found"));
    }

    private void applyOwner(BusinessGroup g, Long ownerUserId) {
        if (ownerUserId == null) {
            g.setOwner(null);
            return;
        }
        AppUser owner = appUserRepository
                .findById(ownerUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "owner user not found"));
        g.setOwner(owner);
    }

    private static String normalizeGroupCode(String raw) {
        String t = raw.trim().toLowerCase(Locale.ROOT).replace(' ', '_');
        if (!t.matches("[a-z0-9][a-z0-9_-]{0,62}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "invalid group code: use lowercase letters, digits, hyphen, underscore; max 63 chars");
        }
        return t;
    }

    /** Only elevated role allowed for PUT /groups/{id}/members — Analyst. Owner is via {@code owner_user_id} (platform). */
    private static GroupMembershipRole parseMemberRoleForUpsert(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "role required");
        }
        String t = raw.trim();
        if ("BUSINESS_GROUP_ANALYST".equals(t)) {
            return GroupMembershipRole.BUSINESS_GROUP_ANALYST;
        }
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "group membership role must be BUSINESS_GROUP_ANALYST; "
                        + "designated owner is set under Platform admin (business group), not membership roles");
    }

    private static String normalizeEmail(String raw) {
        if (raw == null) {
            return null;
        }
        String t = raw.trim();
        return t.isEmpty() ? null : t;
    }

    private static boolean isReasonableEmail(String email) {
        int at = email.indexOf('@');
        return at > 0 && at < email.length() - 1 && email.length() <= 320;
    }
}

package com.galaxy.biportal.access.service;

import com.galaxy.biportal.access.domain.BusinessGroup;
import com.galaxy.biportal.access.domain.BusinessGroupDomain;
import com.galaxy.biportal.access.domain.BusinessGroupSubModule;
import com.galaxy.biportal.access.dto.AccessDtos.BusinessDomainRow;
import com.galaxy.biportal.access.dto.AccessDtos.BusinessSubModuleRow;
import com.galaxy.biportal.access.dto.AccessDtos.CreateBusinessDomainRequest;
import com.galaxy.biportal.access.dto.AccessDtos.CreateBusinessSubModuleRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateBusinessDomainRequest;
import com.galaxy.biportal.access.dto.AccessDtos.UpdateBusinessSubModuleRequest;
import com.galaxy.biportal.access.repository.AppUserRepository;
import com.galaxy.biportal.access.repository.BusinessGroupDomainRepository;
import com.galaxy.biportal.access.repository.BusinessGroupRepository;
import com.galaxy.biportal.access.repository.BusinessGroupSubModuleRepository;
import com.galaxy.biportal.audit.AuditService;
import com.galaxy.biportal.security.ActorIdentityResolver;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GroupDomainService {

    private final BusinessGroupRepository businessGroupRepository;
    private final BusinessGroupDomainRepository domainRepository;
    private final BusinessGroupSubModuleRepository subModuleRepository;
    private final AppUserRepository appUserRepository;
    private final AuditService auditService;
    private final ActorIdentityResolver actorIdentityResolver;

    /** Default proposer user id — only applied when legacy headers fallback is enabled. */
    private final long defaultActorUserId;

    private final boolean allowLegacyActorHeaders;

    public GroupDomainService(
            BusinessGroupRepository businessGroupRepository,
            BusinessGroupDomainRepository domainRepository,
            BusinessGroupSubModuleRepository subModuleRepository,
            AppUserRepository appUserRepository,
            AuditService auditService,
            ActorIdentityResolver actorIdentityResolver,
            @Value("${biportal.security.default-actor-user-id:0}") long defaultActorUserId,
            @Value("${biportal.security.allow-legacy-actor-headers:false}") boolean allowLegacyActorHeaders) {
        this.businessGroupRepository = businessGroupRepository;
        this.domainRepository = domainRepository;
        this.subModuleRepository = subModuleRepository;
        this.appUserRepository = appUserRepository;
        this.auditService = auditService;
        this.actorIdentityResolver = actorIdentityResolver;
        this.defaultActorUserId = defaultActorUserId;
        this.allowLegacyActorHeaders = allowLegacyActorHeaders;
    }

    @Transactional(readOnly = true)
    public List<BusinessDomainRow> listDomains(long groupId) {
        ensureGroup(groupId);
        return domainRepository.findByGroupIdWithProposerOrderByNameAsc(groupId).stream()
                .map(this::toDomainRow)
                .toList();
    }

    @Transactional
    public BusinessDomainRow createDomain(long groupId, CreateBusinessDomainRequest req) {
        BusinessGroup g = ensureGroup(groupId);
        String code = normalizeCode(req.code());
        if (domainRepository.existsByBusinessGroup_IdAndCode(groupId, code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "domain code already exists in this group");
        }
        var d = new BusinessGroupDomain();
        d.setBusinessGroup(g);
        d.setCode(code);
        d.setName(req.name().trim());
        d.setDescription(blankToNull(req.description()));
        setProposerFromRequest(d);
        d = domainRepository.save(d);
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("groupId", groupId);
        details.put("code", d.getCode());
        details.put("name", d.getName());
        auditService.record("BG_DOMAIN_CREATE", "business_group_domain", d.getId(), "Registered business domain", details);
        return toDomainRow(d);
    }

    @Transactional
    public BusinessDomainRow updateDomain(long groupId, long domainId, UpdateBusinessDomainRequest req) {
        BusinessGroupDomain d = domainRepository
                .findByIdAndBusinessGroup_Id(domainId, groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "domain not found"));
        d.setName(req.name().trim());
        d.setDescription(blankToNull(req.description()));
        d = domainRepository.save(d);
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("groupId", groupId);
        details.put("domainId", domainId);
        details.put("name", d.getName());
        auditService.record("BG_DOMAIN_UPDATE", "business_group_domain", d.getId(), "Updated business domain", details);
        return toDomainRow(d);
    }

    @Transactional
    public void deleteDomain(long groupId, long domainId) {
        BusinessGroupDomain d = domainRepository
                .findByIdAndBusinessGroup_Id(domainId, groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "domain not found"));
        String label = d.getName() + " (" + d.getCode() + ")";
        domainRepository.delete(d);
        auditService.record(
                "BG_DOMAIN_DELETE",
                "business_group_domain",
                domainId,
                "Deleted business domain: " + label,
                Map.of("groupId", groupId, "domainId", domainId));
    }

    @Transactional(readOnly = true)
    public List<BusinessSubModuleRow> listSubModules(long groupId, long domainId) {
        ensureGroup(groupId);
        if (domainRepository.findByIdAndBusinessGroup_Id(domainId, groupId).isEmpty()) {
            return List.of();
        }
        return subModuleRepository.findByDomainIdWithProposerOrderByNameAsc(domainId).stream()
                .map(this::toSubModuleRow)
                .toList();
    }

    @Transactional
    public BusinessSubModuleRow createSubModule(long groupId, long domainId, CreateBusinessSubModuleRequest req) {
        BusinessGroupDomain d = ensureDomainInGroup(groupId, domainId);
        String code = normalizeCode(req.code());
        if (subModuleRepository.existsByDomain_IdAndCode(domainId, code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "sub-module code already exists in this domain");
        }
        var sm = new BusinessGroupSubModule();
        sm.setDomain(d);
        sm.setCode(code);
        sm.setName(req.name().trim());
        sm.setDescription(blankToNull(req.description()));
        setProposerFromRequest(sm);
        sm = subModuleRepository.save(sm);
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("groupId", groupId);
        details.put("domainId", domainId);
        details.put("code", sm.getCode());
        details.put("name", sm.getName());
        auditService.record(
                "BG_SUBMODULE_CREATE", "business_group_sub_module", sm.getId(), "Registered sub-module", details);
        return toSubModuleRow(sm);
    }

    @Transactional
    public BusinessSubModuleRow updateSubModule(long groupId, long subModuleId, UpdateBusinessSubModuleRequest req) {
        BusinessGroupSubModule sm = subModuleRepository
                .findByIdAndGroupId(subModuleId, groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "sub-module not found"));
        sm.setName(req.name().trim());
        sm.setDescription(blankToNull(req.description()));
        sm = subModuleRepository.save(sm);
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("groupId", groupId);
        details.put("subModuleId", subModuleId);
        details.put("name", sm.getName());
        auditService.record(
                "BG_SUBMODULE_UPDATE", "business_group_sub_module", sm.getId(), "Updated sub-module", details);
        return toSubModuleRow(sm);
    }

    @Transactional
    public void deleteSubModule(long groupId, long subModuleId) {
        BusinessGroupSubModule sm = subModuleRepository
                .findByIdAndGroupId(subModuleId, groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "sub-module not found"));
        String label = sm.getName() + " (" + sm.getCode() + ")";
        subModuleRepository.delete(sm);
        auditService.record(
                "BG_SUBMODULE_DELETE",
                "business_group_sub_module",
                subModuleId,
                "Deleted sub-module: " + label,
                Map.of("groupId", groupId, "subModuleId", subModuleId));
    }

    private BusinessGroupDomain ensureDomainInGroup(long groupId, long domainId) {
        ensureGroup(groupId);
        return domainRepository
                .findByIdAndBusinessGroup_Id(domainId, groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "domain not found"));
    }

    private BusinessGroup ensureGroup(long groupId) {
        return businessGroupRepository
                .findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "group not found"));
    }

    private BusinessDomainRow toDomainRow(BusinessGroupDomain d) {
        var p = d.getProposedBy();
        return new BusinessDomainRow(
                d.getId(),
                d.getCode(),
                d.getName(),
                d.getDescription(),
                p != null ? p.getId() : null,
                p != null ? p.getDisplayName() : null,
                d.getCreatedAt(),
                d.getUpdatedAt());
    }

    private BusinessSubModuleRow toSubModuleRow(BusinessGroupSubModule sm) {
        var p = sm.getProposedBy();
        return new BusinessSubModuleRow(
                sm.getId(),
                sm.getDomain().getId(),
                sm.getCode(),
                sm.getName(),
                sm.getDescription(),
                p != null ? p.getId() : null,
                p != null ? p.getDisplayName() : null,
                sm.getCreatedAt(),
                sm.getUpdatedAt());
    }

    private Long resolveProposerUserId() {
        Long id = actorIdentityResolver.actorUserIdOrNull();
        if (id != null && appUserRepository.existsById(id)) {
            return id;
        }
        if (allowLegacyActorHeaders
                && defaultActorUserId > 0L
                && appUserRepository.existsById(defaultActorUserId)) {
            return defaultActorUserId;
        }
        return null;
    }

    private void setProposerFromRequest(BusinessGroupDomain d) {
        Long id = resolveProposerUserId();
        if (id != null) {
            d.setProposedBy(appUserRepository.getReferenceById(id));
        }
    }

    private void setProposerFromRequest(BusinessGroupSubModule sm) {
        Long id = resolveProposerUserId();
        if (id != null) {
            sm.setProposedBy(appUserRepository.getReferenceById(id));
        }
    }

    private static String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static String normalizeCode(String raw) {
        String t = raw.trim().toLowerCase(Locale.ROOT).replace(' ', '_');
        if (!t.matches("[a-z0-9][a-z0-9_-]{0,62}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "invalid code: use lowercase letters, digits, hyphen, underscore; max 63 chars");
        }
        return t;
    }
}

package com.galaxy.biportal.access.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

public final class AccessDtos {

    private AccessDtos() {
    }

    public record GroupSummary(
            long id,
            String code,
            String name,
            String description,
            Long ownerUserId,
            String ownerDisplayName,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt) {}

    /** Profile fields editable from Group access UI; designated owner is managed elsewhere (platform admin). */
    public record UpdateGroupRequest(@NotBlank String name, String description) {}

    /** Platform admin: name, description, and designated owner. */
    public record PutGroupPlatformRequest(@NotBlank String name, String description, Long ownerUserId) {}

    public record CreateGroupRequest(
            @NotBlank String code,
            @NotBlank String name,
            String description,
            @NotNull Long ownerUserId) {}

    public record UpdateUserRequest(
            @NotBlank String displayName,
            String email,
            @NotNull Boolean globalAdmin
    ) {}

    public record UserSummary(
            long id,
            String username,
            String displayName,
            boolean globalAdmin,
            String email,
            String identityProvider,
            String externalSubject,
            String externalTenantId
    ) {
        /** Same as {@link #username}; stable internal handle (e.g. {@code alice}). */
        @JsonProperty("internalUserId")
        public String internalUserId() {
            return username;
        }
    }

    /**
     * @param platformAdmin when true, the user has platform-wide admin rights; {@code role} still reflects
     *     membership in this group (scope / audit) and must not be read as capping their global access.
     */
    public record MemberRow(
            long membershipId,
            long userId,
            String username,
            String displayName,
            String role,
            boolean platformAdmin
    ) {
        @JsonProperty("internalUserId")
        public String internalUserId() {
            return username;
        }
    }

    public record CreateUserRequest(
            @NotBlank @JsonAlias("internalUserId") String username,
            @NotBlank String displayName,
            Boolean globalAdmin,
            /** Optional; stored for notifications and IdP alignment (see {@code app_users.email}). */
            String email
    ) {}

    public record PutMemberRequest(@NotNull Long userId, @NotBlank String role) {}

    /** Self-service: update portal contact email for the signed-in user only. */
    public record PutMeContactRequest(
            /** Blank or null clears {@code app_users.email}. */
            @Size(max = 320) String email
    ) {}

    public record AuditEventRow(
            long id,
            String at,
            Long actorUserId,
            String actorLabel,
            String requestId,
            String ip,
            String action,
            String resourceType,
            String resourceId,
            String summary,
            String detailsJson
    ) {}

    public record BusinessDomainRow(
            long id,
            String code,
            String name,
            String description,
            Long proposerUserId,
            String proposerDisplayName,
            OffsetDateTime proposedAt,
            OffsetDateTime updatedAt) {}

    public record CreateBusinessDomainRequest(@NotBlank String code, @NotBlank String name, String description) {}

    public record UpdateBusinessDomainRequest(@NotBlank String name, String description) {}

    public record BusinessSubModuleRow(
            long id,
            long domainId,
            String code,
            String name,
            String description,
            Long proposerUserId,
            String proposerDisplayName,
            OffsetDateTime proposedAt,
            OffsetDateTime updatedAt) {}

    public record CreateBusinessSubModuleRequest(@NotBlank String code, @NotBlank String name, String description) {}

    public record UpdateBusinessSubModuleRequest(@NotBlank String name, String description) {}

}

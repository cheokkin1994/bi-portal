package com.galaxy.biportal.access.domain;

public enum GroupMembershipRole {
    BUSINESS_GROUP_OWNER,
    BUSINESS_GROUP_ANALYST,
    VIEWER;

    public static GroupMembershipRole fromCode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("role required");
        }
        return GroupMembershipRole.valueOf(raw.trim());
    }
}

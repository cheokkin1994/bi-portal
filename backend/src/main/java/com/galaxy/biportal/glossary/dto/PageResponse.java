package com.galaxy.biportal.glossary.dto;

import java.util.List;

public record PageResponse<T>(
        List<T> data,
        int page,
        int pageSize,
        long total,
        int totalPages
) {
}

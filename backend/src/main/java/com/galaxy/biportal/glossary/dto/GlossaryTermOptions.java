package com.galaxy.biportal.glossary.dto;

import java.util.List;

public record GlossaryTermOptions(
        List<String> businessDomains,
        List<String> subModules,
        List<String> owners
) {
}


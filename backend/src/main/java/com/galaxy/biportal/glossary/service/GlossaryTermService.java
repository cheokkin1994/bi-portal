package com.galaxy.biportal.glossary.service;

import com.galaxy.biportal.glossary.domain.GlossaryTerm;
import com.galaxy.biportal.glossary.dto.GlossaryTermListItem;
import com.galaxy.biportal.glossary.dto.GlossaryTermOptions;
import com.galaxy.biportal.glossary.dto.GlossaryTermQuery;
import com.galaxy.biportal.glossary.dto.PageResponse;
import com.galaxy.biportal.glossary.repository.GlossaryTermRepository;
import com.galaxy.biportal.glossary.repository.GlossaryTermSpecification;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class GlossaryTermService {

    private final GlossaryTermRepository glossaryTermRepository;
    private static final int OPTIONS_LIMIT = 50;

    public GlossaryTermService(GlossaryTermRepository glossaryTermRepository) {
        this.glossaryTermRepository = glossaryTermRepository;
    }

    public PageResponse<GlossaryTermListItem> list(GlossaryTermQuery query) {
        String sortField = normalizeSortField(query.sortByOrDefault());
        Sort.Direction direction = "asc".equalsIgnoreCase(query.sortOrderOrDefault())
                ? Sort.Direction.ASC
                : Sort.Direction.DESC;

        Sort sort = Sort.by(direction, sortField).and(Sort.by(Sort.Direction.ASC, "id"));

        PageRequest pageRequest = PageRequest.of(query.pageOrDefault() - 1, query.pageSizeOrDefault(), sort);
        Page<GlossaryTerm> page = glossaryTermRepository.findAll(GlossaryTermSpecification.byQuery(query), pageRequest);

        List<GlossaryTermListItem> items = page.stream()
                .map(this::toListItem)
                .toList();

        return new PageResponse<>(
                items,
                query.pageOrDefault(),
                query.pageSizeOrDefault(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }

    public GlossaryTermOptions options() {
        var limit = PageRequest.of(0, OPTIONS_LIMIT);
        return new GlossaryTermOptions(
                glossaryTermRepository.findDistinctBusinessDomains(limit),
                glossaryTermRepository.findDistinctSubModules(limit),
                glossaryTermRepository.findDistinctOwners(limit)
        );
    }

    public List<String> searchBusinessDomains(String q) {
        return glossaryTermRepository.searchBusinessDomains(q, PageRequest.of(0, OPTIONS_LIMIT));
    }

    public List<String> searchSubModules(String q) {
        return glossaryTermRepository.searchSubModules(q, PageRequest.of(0, OPTIONS_LIMIT));
    }

    public List<String> searchOwners(String q) {
        return glossaryTermRepository.searchOwners(q, PageRequest.of(0, OPTIONS_LIMIT));
    }

    private String normalizeSortField(String sortBy) {
        return switch (sortBy) {
            case "name", "englishName", "businessDomain", "subModule", "owner", "status", "id" -> sortBy;
            case "updatedAt" -> "updatedAt";
            default -> "updatedAt";
        };
    }

    private GlossaryTermListItem toListItem(GlossaryTerm term) {
        return new GlossaryTermListItem(
                term.getId(),
                term.getName(),
                term.getEnglishName(),
                term.getBusinessDomain(),
                term.getSubModule(),
                term.getOwner(),
                term.getDescription(),
                term.getFormula(),
                term.getSqlInfo(),
                term.getStatus(),
                term.getApprovalStatus(),
                term.getUpdatedAt()
        );
    }
}

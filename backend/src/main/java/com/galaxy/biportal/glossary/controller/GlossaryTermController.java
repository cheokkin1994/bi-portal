package com.galaxy.biportal.glossary.controller;

import com.galaxy.biportal.glossary.dto.GlossaryTermListItem;
import com.galaxy.biportal.glossary.dto.GlossaryTermQuery;
import com.galaxy.biportal.glossary.dto.PageResponse;
import com.galaxy.biportal.glossary.service.GlossaryTermService;
import jakarta.validation.Valid;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/glossary/terms")
public class GlossaryTermController {

    private final GlossaryTermService glossaryTermService;

    public GlossaryTermController(GlossaryTermService glossaryTermService) {
        this.glossaryTermService = glossaryTermService;
    }

    @GetMapping
    public PageResponse<GlossaryTermListItem> list(@Valid @ModelAttribute GlossaryTermQuery query) {
        return glossaryTermService.list(query);
    }
}

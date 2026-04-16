package com.galaxy.biportal.glossary.controller;

import com.galaxy.biportal.glossary.dto.GlossaryTermListItem;
import com.galaxy.biportal.glossary.dto.GlossaryTermOptions;
import com.galaxy.biportal.glossary.dto.GlossaryTermQuery;
import com.galaxy.biportal.glossary.dto.PageResponse;
import com.galaxy.biportal.glossary.service.GlossaryTermService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestParam;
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

    @GetMapping("/options")
    public GlossaryTermOptions options() {
        return glossaryTermService.options();
    }

    @GetMapping("/options/business-domains")
    public List<String> businessDomains(@RequestParam(name = "q", required = false) String q) {
        return glossaryTermService.searchBusinessDomains(q);
    }

    @GetMapping("/options/sub-modules")
    public List<String> subModules(@RequestParam(name = "q", required = false) String q) {
        return glossaryTermService.searchSubModules(q);
    }

    @GetMapping("/options/owners")
    public List<String> owners(@RequestParam(name = "q", required = false) String q) {
        return glossaryTermService.searchOwners(q);
    }
}

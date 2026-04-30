package com.galaxy.biportal.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class HomeController {

    /**
     * SPA entry points: direct navigation / refresh must serve {@code index.html} so the client router can run.
     * API routes live under {@code /api/**} and are not matched here.
     */
    @GetMapping({
        "/",
        "/glossary",
        "/glossary/",
        "/business-groups",
        "/business-groups/",
        "/platform",
        "/platform/"
    })
    public String index() {
        return "forward:/index.html";
    }
}

package com.galaxy.biportal.web;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.web.servlet.error.ErrorViewResolver;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.ModelAndView;

/**
 * Serves the SPA shell for HTML navigations that do not match a controller or static file, so
 * direct URLs and refresh work. API 404s stay JSON; missing static assets stay 404.
 */
@Component
public class SpaErrorViewResolver implements ErrorViewResolver {

    private static final Pattern STATIC_EXT =
            Pattern.compile("\\.(js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|eot|json|txt|xml|html)$", Pattern.CASE_INSENSITIVE);

    @Override
    public ModelAndView resolveErrorView(HttpServletRequest request, HttpStatus status, Map<String, Object> model) {
        if (status != HttpStatus.NOT_FOUND) {
            return null;
        }
        // During error dispatch the servlet URI is often "/error"; use the original request path.
        String uri = errorRequestUri(request);
        if (uri.startsWith("/api/")) {
            return null;
        }
        if (uri.startsWith("/assets/")) {
            return null;
        }
        int q = uri.indexOf('?');
        String path = q >= 0 ? uri.substring(0, q) : uri;
        int lastSlash = path.lastIndexOf('/');
        String lastSegment = lastSlash >= 0 ? path.substring(lastSlash + 1) : path;
        if (!lastSegment.isEmpty() && STATIC_EXT.matcher(lastSegment).find()) {
            return null;
        }
        return new ModelAndView("forward:/index.html");
    }

    private static String errorRequestUri(HttpServletRequest request) {
        Object attr = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        if (attr instanceof String s && !s.isBlank()) {
            return s;
        }
        return request.getRequestURI();
    }
}

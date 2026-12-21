package com.financialtracker.security;

import com.financialtracker.common.exception.Errors;
import com.github.benmanes.caffeine.cache.*;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

public final class RequestGuard extends OncePerRequestFilter {
    private final Cache<String,AtomicInteger> attempts=Caffeine.newBuilder().maximumSize(20000)
        .expireAfterWrite(Duration.ofMinutes(1)).build();
    private final String origin;
    private final Errors errors;
    public RequestGuard(String origin,Errors errors) { this.origin=origin; this.errors=errors; }

    @Override
    protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
            throws IOException, ServletException {
        if(!Set.of("GET","HEAD","OPTIONS").contains(req.getMethod())) {
            // Cross-site forms cannot set this header. Preflight only permits our exact UI origin.
            if(!origin.equals(req.getHeader("Origin")) || !"1".equals(req.getHeader("X-Finleaf"))) {
                errors.reject(req,res,HttpStatus.FORBIDDEN,"Untrusted request origin or missing header.");
                return;
            }
            String path=req.getRequestURI();
            if(path.startsWith("/api/v1/auth/") || path.endsWith("/password")) {
                boolean refresh=path.endsWith("/refresh") || path.endsWith("/logout");
                String bucket=req.getRemoteAddr()+(refresh ? ":session" : ":credentials");
                if(attempts.get(bucket,k -> new AtomicInteger()).incrementAndGet()>(refresh ? 60 : 12)) {
                    res.setHeader("Retry-After","60");
                    errors.reject(req,res,HttpStatus.TOO_MANY_REQUESTS,"Try again in one minute.");
                    return;
                }
            }
        }
        chain.doFilter(req,res);
    }
}

package com.financialtracker.common.exception;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Instant;
import java.util.*;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class Errors extends ResponseEntityExceptionHandler {
    public record Problem(int status,String code,String message,String path,Instant timestamp,Map<String,String> fields) {}
    private final ObjectMapper mapper;
    public Errors(ObjectMapper mapper) { this.mapper=mapper; }
    public void reject(HttpServletRequest request,HttpServletResponse response,HttpStatus status,String message)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType("application/json");
        mapper.writeValue(response.getOutputStream(),new Problem(status.value(),status.name(),message,
            request.getRequestURI(),Instant.now(),Map.of()));
    }
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex,Object body,HttpHeaders headers,
            HttpStatusCode status,org.springframework.web.context.request.WebRequest request) {
        Map<String,String> fields=new LinkedHashMap<>();
        if(ex instanceof MethodArgumentNotValidException invalid)
            invalid.getBindingResult().getFieldErrors().forEach(f -> fields.put(f.getField(),f.getDefaultMessage()));
        String message=ex instanceof ResponseStatusException e && e.getReason()!=null
            ? e.getReason() : "Check the request and try again.";
        String path=((org.springframework.web.context.request.ServletWebRequest)request).getRequest().getRequestURI();
        return ResponseEntity.status(status).headers(headers).body(new Problem(status.value(),
            HttpStatus.valueOf(status.value()).name(),message,path,Instant.now(),fields));
    }
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Problem> failure(Exception ex,HttpServletRequest req) {
        boolean conflict=ex instanceof DataIntegrityViolationException || ex instanceof ConcurrencyFailureException;
        HttpStatus status=conflict ? HttpStatus.CONFLICT : HttpStatus.INTERNAL_SERVER_ERROR;
        if(!conflict) logger.error("Request failed with "+ex.getClass().getName());
        return ResponseEntity.status(status).body(new Problem(status.value(),status.name(),
            conflict ? "Record already exists or was changed. Please retry." : "Unable to complete the request.",
            req.getRequestURI(),Instant.now(),Map.of()));
    }
}

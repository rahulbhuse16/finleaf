package com.financialtracker.common;

import java.util.List;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

public record PageResult<T>(List<T> items,long total,int page,int size,long totalPages) {
    public PageResult(List<T> items,long total,int page,int size) {
        this(items,total,page,size,(total+size-1)/size);
    }
    public static long offset(int page,int size) {
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(BAD_REQUEST,"Invalid pagination.");
        return (long)page*size;
    }
}

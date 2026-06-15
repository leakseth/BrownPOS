package com.brownpos.backend.service;

public class AbaPaywayClientException extends RuntimeException {

    public enum Type {
        INVALID_API_URL,
        REJECTED_REQUEST,
        CONNECTION_ERROR
    }

    private final Type type;
    private final String safeReason;
    private final Integer httpStatus;

    public AbaPaywayClientException(Type type, String safeReason, Throwable cause) {
        this(type, safeReason, null, cause);
    }

    public AbaPaywayClientException(Type type, String safeReason, Integer httpStatus, Throwable cause) {
        super(safeReason, cause);
        this.type = type;
        this.safeReason = safeReason;
        this.httpStatus = httpStatus;
    }

    public Type getType() {
        return type;
    }

    public String getSafeReason() {
        return safeReason;
    }

    public Integer getHttpStatus() {
        return httpStatus;
    }
}

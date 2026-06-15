package com.brownpos.backend.entity;

public enum CashMovementType {
    // V2 API-facing movement types
    CASH_IN,
    CASH_OUT,
    REFUND,
    ADJUSTMENT,

    // Backward-compatible internal movement types already used in service logic
    OPENING_FLOAT,
    SALE_CASH_IN,
    REFUND_CASH_OUT,
    MANUAL_IN,
    MANUAL_OUT
}

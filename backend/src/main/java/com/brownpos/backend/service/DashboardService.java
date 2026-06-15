package com.brownpos.backend.service;

import com.brownpos.backend.dto.DashboardSummaryResponse;
import com.brownpos.backend.dto.DashboardAnalyticsResponse;

import java.time.LocalDateTime;

public interface DashboardService {
    DashboardSummaryResponse getSummary();

    DashboardAnalyticsResponse getAnalytics(LocalDateTime from, LocalDateTime to);
}

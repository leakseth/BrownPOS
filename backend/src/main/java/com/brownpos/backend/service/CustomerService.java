package com.brownpos.backend.service;

import com.brownpos.backend.dto.CustomerRequest;
import com.brownpos.backend.dto.CustomerResponse;
import com.brownpos.backend.dto.PageResponse;

import java.util.List;

public interface CustomerService {
    PageResponse<CustomerResponse> getCustomers(int page, int size, String keyword);

    List<CustomerResponse> getAllCustomers(String keyword);

    CustomerResponse getCustomerById(Long id);

    CustomerResponse createCustomer(CustomerRequest request);

    CustomerResponse updateCustomer(Long id, CustomerRequest request);

    void deleteCustomer(Long id);
}

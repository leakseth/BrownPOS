package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CustomerRequest;
import com.brownpos.backend.dto.CustomerResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.Customer;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.CustomerMapper;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.service.CustomerService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerServiceImpl implements CustomerService {

    private final CustomerRepository customerRepository;
    private final CustomerMapper customerMapper;

    @Override
    public PageResponse<CustomerResponse> getCustomers(int page, int size, String keyword) {
        String normalizedKeyword = StringUtils.hasText(keyword) ? keyword.trim() : null;
        Page<Customer> result = customerRepository.findCustomers(
                normalizedKeyword,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdDate"))
        );
        return PageResponse.from(result.map(customerMapper::toResponse));
    }

    @Override
    public List<CustomerResponse> getAllCustomers(String keyword) {
        List<Customer> customers;
        if (StringUtils.hasText(keyword)) {
            customers = customerRepository.findByNameContainingIgnoreCaseOrPhoneContainingIgnoreCase(keyword.trim(), keyword.trim());
        } else {
            customers = customerRepository.findAll();
        }

        return customers.stream().map(customerMapper::toResponse).toList();
    }

    @Override
    public CustomerResponse getCustomerById(Long id) {
        Customer customer = findCustomer(id);
        return customerMapper.toResponse(customer);
    }

    @Override
    @Transactional
    public CustomerResponse createCustomer(CustomerRequest request) {
        Customer customer = new Customer();
        copyRequestToEntity(request, customer);
        return customerMapper.toResponse(customerRepository.save(customer));
    }

    @Override
    @Transactional
    public CustomerResponse updateCustomer(Long id, CustomerRequest request) {
        Customer customer = findCustomer(id);
        copyRequestToEntity(request, customer);
        return customerMapper.toResponse(customerRepository.save(customer));
    }

    @Override
    @Transactional
    public void deleteCustomer(Long id) {
        Customer customer = findCustomer(id);
        customerRepository.delete(customer);
    }

    private Customer findCustomer(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found with ID: " + id));
    }

    private void copyRequestToEntity(CustomerRequest request, Customer customer) {
        customer.setName(request.getName().trim());
        customer.setPhone(request.getPhone());
        customer.setEmail(request.getEmail());
        customer.setAddress(request.getAddress());
        if (request.getActive() != null) {
            customer.setActive(request.getActive());
        }
    }
}

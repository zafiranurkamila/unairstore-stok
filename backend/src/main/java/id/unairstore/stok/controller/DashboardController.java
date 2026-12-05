package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.DashboardResponse;
import id.unairstore.stok.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping
    public DashboardResponse summary(@RequestParam(required = false) Long storeId) {
        return dashboardService.summary(storeId);
    }
}

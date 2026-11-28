import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { ManagementService, SessionUser } from "./management.service";
import { OperationsService } from "./operations.service";

@Controller("dashboard")
@UseGuards(AuthGuard)
export class DashboardController {
  constructor(
    private readonly operations: OperationsService,
    private readonly management: ManagementService
  ) {}

  @Get()
  async get(@Req() request: { user: SessionUser }) {
    return this.operations.getDashboard(await this.management.scopeFor(request.user));
  }
}

import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { ManagementService, SessionUser } from "./management.service";
import { OperationsService } from "./operations.service";

@Controller("alerts")
@UseGuards(AuthGuard)
export class AlertsController {
  constructor(
    private readonly operations: OperationsService,
    private readonly management: ManagementService
  ) {}

  @Get()
  async list(@Req() request: { user: SessionUser }) {
    return this.operations.listAlerts(await this.management.scopeFor(request.user));
  }
}

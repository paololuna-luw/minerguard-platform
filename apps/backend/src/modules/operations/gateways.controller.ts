import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { ManagementService, SessionUser } from "./management.service";
import { OperationsService } from "./operations.service";

@Controller("gateways")
@UseGuards(AuthGuard)
export class GatewaysController {
  constructor(
    private readonly operations: OperationsService,
    private readonly management: ManagementService
  ) {}

  @Get()
  async list(@Req() request: { user: SessionUser }) {
    return this.operations.listGateways(await this.management.scopeFor(request.user));
  }
}

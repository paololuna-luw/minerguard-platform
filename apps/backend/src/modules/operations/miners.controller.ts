import { Controller, Get, Param, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { ManagementService, SessionUser } from "./management.service";
import { OperationsService } from "./operations.service";

@Controller("miners")
@UseGuards(AuthGuard)
export class MinersController {
  constructor(
    private readonly operations: OperationsService,
    private readonly management: ManagementService
  ) {}

  @Get()
  async list(@Req() request: { user: SessionUser }) {
    return this.operations.listMiners(await this.management.scopeFor(request.user));
  }

  @Get(":id/history")
  async history(@Param("id") id: string, @Req() request: { user: SessionUser }) {
    return this.management.minerHistory(id, await this.management.scopeFor(request.user));
  }
}
